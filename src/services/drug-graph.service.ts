/**
 * 药物相互作用知识图谱服务
 * 构建和管理药物相互作用图谱，提供查询功能
 */

import * as fs from 'fs';
import * as path from 'path';
import { DrugGraph, DrugNode, DrugEdge, InteractionType, InteractionResult } from '../types/graph.types';
import { InteractionSeverity } from '../types/risk.types';
import { createLogger } from '../utils/logger';
import { DrugNotFoundError, DataFormatError, FileOperationError } from '../types/errors';

const logger = createLogger();

// 数据文件路径
const DATA_FILE_PATH = path.join(__dirname, '../../data/drug-interactions.json');

/**
 * 将字符串转换为 InteractionType 枚举
 */
function parseInteractionType(typeStr: string): InteractionType {
  const typeMap: Record<string, InteractionType> = {
    'contraindicated': InteractionType.CONTRAINDICATED,
    'severe': InteractionType.SEVERE,
    'moderate': InteractionType.MODERATE,
    'mild': InteractionType.MILD,
    'unknown': InteractionType.UNKNOWN
  };
  return typeMap[typeStr.toLowerCase()] || InteractionType.UNKNOWN;
}

/**
 * 从JSON文件加载药物相互作用数据
 * @throws FileOperationError 当文件不存在或无法读取时
 * @throws DataFormatError 当 JSON 格式错误时
 */
function loadDrugInteractionsFromFile(): DrugEdge[] {
  const dataPath = path.resolve(DATA_FILE_PATH);

  // 验证文件存在
  if (!fs.existsSync(dataPath)) {
    const error = new FileOperationError(`药物相互作用数据文件不存在: ${dataPath}`, 'read', dataPath);
    logger.error(error.toString());
    throw error;
  }

  try {
    const fileContent = fs.readFileSync(dataPath, 'utf-8');

    // 验证 JSON 格式
    let rawData: any;
    try {
      rawData = JSON.parse(fileContent);
    } catch (parseError) {
      const error = new DataFormatError(`药物相互作用数据 JSON 格式错误: ${(parseError as Error).message}`, dataPath, undefined);
      logger.error(error.toString());
      throw error;
    }

    // 验证数据结构
    if (!Array.isArray(rawData)) {
      const error = new DataFormatError('药物相互作用数据应为数组格式', dataPath, undefined);
      logger.error(error.toString());
      throw error;
    }

    // 转换 interactionType 字符串为枚举值
    return rawData.map((item: any, index: number) => {
      // 验证必要字段
      if (!item.source || !item.target) {
        logger.warn(`跳过无效数据项 (行 ${index + 1}): 缺少 source 或 target`);
      }
      return {
        source: item.source || '',
        target: item.target || '',
        interactionType: parseInteractionType(item.interactionType),
        severity: item.severity || 0,
        description: item.description || '',
        suggestion: item.suggestion || '',
        clinicalEffect: item.clinicalEffect || ''
      };
    }).filter(item => item.source && item.target);
  } catch (error) {
    if (error instanceof DataFormatError || error instanceof FileOperationError) {
      throw error;
    }
    const err = new FileOperationError(`加载药物相互作用数据失败: ${(error as Error).message}`, 'read', dataPath);
    logger.error(err.toString());
    throw err;
  }
}

// 从文件加载药物相互作用数据
const drugInteractionsData: DrugEdge[] = loadDrugInteractionsFromFile();

/**
 * 药物图谱服务类
 */
export class DrugGraphService {
  private graph: DrugGraph;
  private drugNodes: Map<string, DrugNode>;

  constructor() {
    this.graph = {
      nodes: new Map(),
      edges: [],
      adjacencyList: new Map()
    };
    this.drugNodes = new Map();
    this.buildGraph();
  }

  /**
   * 从内置数据构建图谱
   */
  buildGraph(): void {
    logger.info('开始构建药物相互作用图谱...');

    // 添加所有药物节点
    const drugSet = new Set<string>();
    for (const edge of drugInteractionsData) {
      drugSet.add(edge.source);
      drugSet.add(edge.target);
    }

    let nodeIndex = 0;
    for (const drugName of drugSet) {
      const node: DrugNode = {
        id: `drug_${nodeIndex++}`,
        name: drugName,
        genericName: drugName,
        category: '未知',
        aliases: []
      };
      this.graph.nodes.set(drugName, node);
      this.drugNodes.set(drugName, node);
    }

    // 添加边
    for (const edge of drugInteractionsData) {
      this.graph.edges.push(edge);

      // 建立邻接表
      if (!this.graph.adjacencyList.has(edge.source)) {
        this.graph.adjacencyList.set(edge.source, []);
      }
      this.graph.adjacencyList.get(edge.source)!.push(edge);

      // 双向边
      if (!this.graph.adjacencyList.has(edge.target)) {
        this.graph.adjacencyList.set(edge.target, []);
      }
      this.graph.adjacencyList.get(edge.target)!.push({
        ...edge,
        source: edge.target,
        target: edge.source
      });
    }

    logger.info(`图谱构建完成: ${this.graph.nodes.size} 个药物节点, ${this.graph.edges.length} 条相互作用边`);
  }

  /**
   * 检查药物是否在图谱中
   */
  hasDrug(drugName: string): boolean {
    const normalized = this.normalizeDrugName(drugName);
    return this.graph.nodes.has(normalized);
  }

  /**
   * 查询两种药物是否有相互作用
   */
  checkInteraction(drugA: string, drugB: string): InteractionResult {
    const normalizedA = this.normalizeDrugName(drugA);
    const normalizedB = this.normalizeDrugName(drugB);

    // 检查药物是否在图谱中（用于调试日志）
    const hasA = this.graph.nodes.has(normalizedA);
    const hasB = this.graph.nodes.has(normalizedB);

    if (!hasA) {
      logger.warn(`药物 "${drugA}" (${normalizedA}) 不在知识图谱中`);
    }
    if (!hasB) {
      logger.warn(`药物 "${drugB}" (${normalizedB}) 不在知识图谱中`);
    }

    const edges = this.graph.adjacencyList.get(normalizedA) || [];
    const found = edges.find(e =>
      (e.source === normalizedA && e.target === normalizedB) ||
      (e.source === normalizedB && e.target === normalizedA)
    );

    return {
      exists: !!found,
      drugA: normalizedA,
      drugB: normalizedB,
      edge: found
    };
  }

  /**
   * 获取相互作用详情
   */
  getInteractionDetails(drugA: string, drugB: string): DrugEdge | null {
    const result = this.checkInteraction(drugA, drugB);
    return result.edge || null;
  }

  /**
   * 获取严重程度分数
   */
  getInteractionSeverity(interactionType: InteractionType): number {
    switch (interactionType) {
      case InteractionType.CONTRAINDICATED:
        return InteractionSeverity.CONTRAINDICATED;
      case InteractionType.SEVERE:
        return InteractionSeverity.SEVERE;
      case InteractionType.MODERATE:
        return InteractionSeverity.MODERATE;
      case InteractionType.MILD:
        return InteractionSeverity.MILD;
      default:
        return InteractionSeverity.UNKNOWN;
    }
  }

  /**
   * 规范化药物名称
   */
  private normalizeDrugName(drugName: string): string {
    return drugName.trim().toUpperCase();
  }

  /**
   * 获取所有药物列表
   */
  getAllDrugs(): string[] {
    return Array.from(this.graph.nodes.keys());
  }

  /**
   * 获取图谱统计信息
   */
  getGraphStats(): { nodeCount: number; edgeCount: number } {
    return {
      nodeCount: this.graph.nodes.size,
      edgeCount: this.graph.edges.length
    };
  }
}

export default DrugGraphService;
