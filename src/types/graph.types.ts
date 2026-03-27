/**
 * 药物知识图谱类型定义
 * 定义药物节点、边和相互作用类型
 */

/**
 * 相互作用类型枚举
 */
export enum InteractionType {
  CONTRAINDICATED = 'contraindicated',   // 禁忌
  SEVERE = 'severe',                     // 严重
  MODERATE = 'moderate',                  // 中度
  MILD = 'mild',                          // 轻度
  UNKNOWN = 'unknown'                     // 未知
}

/**
 * 药物节点（知识图谱中的药物实体）
 */
export interface DrugNode {
  id: string;
  name: string;
  genericName: string;
  category: string;
  aliases: string[];
}

/**
 * 药物相互作用边（知识图谱中的相互作用关系）
 */
export interface DrugEdge {
  source: string;           // 药物A名称
  target: string;           // 药物B名称
  interactionType: InteractionType;
  severity: number;         // 1-5分，5为最严重
  description: string;     // 相互作用描述
  suggestion: string;       // 处理建议
  clinicalEffect: string;  // 临床影响
}

/**
 * 药物相互作用图谱
 */
export interface DrugGraph {
  nodes: Map<string, DrugNode>;
  edges: DrugEdge[];
  adjacencyList: Map<string, DrugEdge[]>;
}

/**
 * 图谱查询结果
 */
export interface InteractionResult {
  exists: boolean;
  drugA: string;
  drugB: string;
  edge?: DrugEdge;
}
