/**
 * 风险检测类型定义
 * 定义风险案例、风险等级和跨科室患者
 */

/**
 * 风险等级枚举
 */
export enum RiskLevel {
  HIGH = 'high',     // 高风险
  MEDIUM = 'medium', // 中风险
  LOW = 'low',       // 低风险
  NONE = 'none'      // 无风险
}

/**
 * 相互作用严重程度枚举
 */
export enum InteractionSeverity {
  CONTRAINDICATED = 5,  // 禁忌 - 5分
  SEVERE = 4,           // 严重 - 4分
  MODERATE = 3,         // 中度 - 3分
  MILD = 2,             // 轻度 - 2分
  UNKNOWN = 1,          // 未知 - 1分
  NONE = 0              // 无相互作用 - 0分
}

/**
 * 跨科室就诊患者
 */
export interface CrossDeptPatient {
  patientId: string;
  patientName: string;
  departments: string[];
  orderCount: number;
  drugs: string[];
}

/**
 * 风险案例
 */
export interface RiskCase {
  id: string;
  patientId: string;
  patientName: string;
  drugA: string;
  drugB: string;
  interactionType: InteractionType;
  severity: number;
  riskLevel: RiskLevel;
  departments: string[];
  description: string;
  suggestion: string;
  detectedAt: Date;
}

import { InteractionType } from './graph.types';
