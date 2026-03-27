/**
 * 跨科室风险检测服务
 * 检测跨科室用药中的药物相互作用风险
 */

import { PatientOrder, PatientOrders } from '../types/order.types';
import { DrugGraphService } from './drug-graph.service';
import { RiskCase, RiskLevel, InteractionSeverity, CrossDeptPatient } from '../types/risk.types';
import { InteractionType } from '../types/graph.types';
import { createLogger } from '../utils/logger';
import { ValidationError } from '../types/errors';

const logger = createLogger();

/**
 * 风险检测服务类
 */
export class RiskDetectorService {
  private drugGraphService: DrugGraphService;

  constructor(drugGraphService: DrugGraphService) {
    this.drugGraphService = drugGraphService;
  }

  /**
   * 识别跨科室就诊患者
   * @throws ValidationError 当患者数据为空时
   */
  detectCrossDeptPatients(patientOrdersMap: Map<string, PatientOrders>): CrossDeptPatient[] {
    // 验证输入数据
    if (!patientOrdersMap || patientOrdersMap.size === 0) {
      logger.warn('患者数据为空，无法检测跨科室患者');
      return [];
    }

    const crossDeptPatients: CrossDeptPatient[] = [];

    for (const [patientId, patientData] of patientOrdersMap) {
      // 验证患者数据完整性
      if (!patientData || !patientData.departments || patientData.departments.length === 0) {
        logger.warn(`跳过无效患者数据: ${patientId}`);
        continue;
      }

      const uniqueDepts = new Set(patientData.departments);

      // 如果患者在多个科室有就诊记录
      if (uniqueDepts.size > 1) {
        const drugs = [...new Set(patientData.orders.map(o => o.drug.name))];

        crossDeptPatients.push({
          patientId: patientData.patientId,
          patientName: patientData.patientName,
          departments: patientData.departments,
          orderCount: patientData.orderCount,
          drugs: drugs
        });

        logger.info(`检测到跨科室患者: ${patientData.patientName}, 就诊科室: ${patientData.departments.join(', ')}`);
      }
    }

    logger.info(`共识别 ${crossDeptPatients.length} 位跨科室就诊患者`);
    return crossDeptPatients;
  }

  /**
   * 检测患者所有药物组合的相互作用
   * @throws ValidationError 当患者数据为空时
   */
  detectDrugInteractions(patientOrdersMap: Map<string, PatientOrders>): RiskCase[] {
    // 验证输入数据
    if (!patientOrdersMap || patientOrdersMap.size === 0) {
      logger.warn('患者数据为空，无法检测药物相互作用');
      return [];
    }

    const riskCases: RiskCase[] = [];
    let caseIndex = 1;
    let patientCount = 0;
    let skippedPatients = 0;

    for (const [patientId, patientData] of patientOrdersMap) {
      patientCount++;

      // 验证患者医嘱数据完整性
      if (!patientData || !patientData.orders || patientData.orders.length === 0) {
        logger.warn(`跳过无效患者数据: ${patientId} (无医嘱记录)`);
        skippedPatients++;
        continue;
      }

      // 获取该患者使用的所有药物
      const drugs = patientData.orders.map(o => o.drug.name);
      const uniqueDrugs = [...new Set(drugs)];

      // 如果只有一种药物或没有药物，跳过
      if (uniqueDrugs.length < 2) {
        continue;
      }

      // 检查所有药物两两组合
      for (let i = 0; i < uniqueDrugs.length; i++) {
        for (let j = i + 1; j < uniqueDrugs.length; j++) {
          const drugA = uniqueDrugs[i];
          const drugB = uniqueDrugs[j];

          try {
            const interaction = this.drugGraphService.checkInteraction(drugA, drugB);

            if (interaction.exists && interaction.edge) {
              const edge = interaction.edge;
              const severity = this.drugGraphService.getInteractionSeverity(edge.interactionType);
              const riskLevel = this.calculateRiskLevel(severity);

              riskCases.push({
                id: `risk_${caseIndex++}`,
                patientId: patientData.patientId,
                patientName: patientData.patientName,
                drugA: edge.source,
                drugB: edge.target,
                interactionType: edge.interactionType,
                severity: severity,
                riskLevel: riskLevel,
                departments: patientData.departments,
                description: edge.description,
                suggestion: edge.suggestion,
                detectedAt: new Date()
              });
            }
          } catch (error) {
            logger.warn(`检测药物相互作用时出错: ${drugA} + ${drugB}, ${(error as Error).message}`);
          }
        }
      }
    }

    if (skippedPatients > 0) {
      logger.warn(`跳过了 ${skippedPatients}/${patientCount} 个无效患者记录`);
    }

    logger.info(`检测到 ${riskCases.length} 个药物相互作用风险案例`);
    return riskCases;
  }

  /**
   * 按严重程度过滤风险案例
   */
  filterBySeverity(riskCases: RiskCase[], minSeverity: number = 0): RiskCase[] {
    return riskCases.filter(rc => rc.severity >= minSeverity);
  }

  /**
   * 按风险等级排序
   */
  rankRisks(riskCases: RiskCase[]): RiskCase[] {
    return riskCases.sort((a, b) => {
      // 首先按严重程度降序
      if (b.severity !== a.severity) {
        return b.severity - a.severity;
      }
      // 然后按风险等级
      const levelOrder = { high: 3, medium: 2, low: 1, none: 0 };
      return (levelOrder[b.riskLevel] || 0) - (levelOrder[a.riskLevel] || 0);
    });
  }

  /**
   * 生成风险摘要
   */
  generateRiskSummary(riskCases: RiskCase[]): {
    total: number;
    highRisk: number;
    mediumRisk: number;
    lowRisk: number;
    byDepartment: Map<string, number>;
    byDrug: Map<string, number>;
  } {
    const summary = {
      total: riskCases.length,
      highRisk: 0,
      mediumRisk: 0,
      lowRisk: 0,
      byDepartment: new Map<string, number>(),
      byDrug: new Map<string, number>()
    };

    for (const rc of riskCases) {
      if (rc.riskLevel === RiskLevel.HIGH) summary.highRisk++;
      else if (rc.riskLevel === RiskLevel.MEDIUM) summary.mediumRisk++;
      else if (rc.riskLevel === RiskLevel.LOW) summary.lowRisk++;

      for (const dept of rc.departments) {
        summary.byDepartment.set(dept, (summary.byDepartment.get(dept) || 0) + 1);
      }

      summary.byDrug.set(rc.drugA, (summary.byDrug.get(rc.drugA) || 0) + 1);
      summary.byDrug.set(rc.drugB, (summary.byDrug.get(rc.drugB) || 0) + 1);
    }

    return summary;
  }

  /**
   * 计算风险等级
   */
  private calculateRiskLevel(severity: number): RiskLevel {
    if (severity >= InteractionSeverity.CONTRAINDICATED) {
      return RiskLevel.HIGH;
    } else if (severity >= InteractionSeverity.SEVERE) {
      return RiskLevel.HIGH;
    } else if (severity >= InteractionSeverity.MODERATE) {
      return RiskLevel.MEDIUM;
    } else {
      return RiskLevel.LOW;
    }
  }
}

export default RiskDetectorService;
