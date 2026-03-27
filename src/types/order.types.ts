/**
 * 医嘱数据类型定义
 * 定义患者医嘱、药品信息和科室类型
 */

/**
 * 科室信息
 */
export interface Department {
  id: string;
  name: string;
  code: string;
}

/**
 * 药品信息
 */
export interface DrugInfo {
  name: string;
  genericName: string;
  category: string;
  dosage: string;
  unit: string;
}

/**
 * 患者医嘱记录
 */
export interface PatientOrder {
  patientId: string;
  patientName: string;
  department: Department;
  drug: DrugInfo;
  startDate: Date;
  endDate: Date;
  doctor: string;
  orderId: string;
}

/**
 * 按患者聚合的医嘱数据
 */
export interface PatientOrders {
  patientId: string;
  patientName: string;
  orders: PatientOrder[];
  departments: string[];
  orderCount: number;
}

export type { PatientOrder as PatientOrderType };
