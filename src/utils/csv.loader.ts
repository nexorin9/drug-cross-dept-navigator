/**
 * CSV 数据加载器
 * 负责加载和解析医嘱数据 CSV 文件
 */

import * as fs from 'fs';
import * as path from 'path';
import { parse } from 'csv-parse';
import { PatientOrder, PatientOrders } from '../types/order.types';
import { createLogger } from './logger';
import { ValidationError, DataFormatError, FileOperationError } from '../types/errors';

const logger = createLogger();

/**
 * CSV 列定义
 */
interface CSVRecord {
  patient_id: string;
  patient_name: string;
  department_id: string;
  department_name: string;
  drug_name: string;
  generic_name: string;
  dosage: string;
  unit: string;
  start_date: string;
  end_date: string;
  doctor: string;
  order_id: string;
}

/**
 * 加载 CSV 文件并解析为记录
 * @throws FileOperationError 当文件不存在或无法读取时
 * @throws DataFormatError 当 CSV 格式错误时
 */
export async function loadCSVFile(filePath: string): Promise<CSVRecord[]> {
  // 验证文件存在
  if (!fs.existsSync(filePath)) {
    const error = new FileOperationError(`CSV 文件不存在: ${filePath}`, 'read', filePath);
    logger.error(error.toString());
    throw error;
  }

  // 验证文件可读
  try {
    fs.accessSync(filePath, fs.constants.R_OK);
  } catch {
    const error = new FileOperationError(`CSV 文件无法读取: ${filePath}`, 'read', filePath);
    logger.error(error.toString());
    throw error;
  }

  // 验证文件扩展名
  if (!filePath.toLowerCase().endsWith('.csv')) {
    const error = new DataFormatError(`文件扩展名不是 .csv: ${filePath}`, filePath, undefined);
    logger.warn(error.toString());
    throw error;
  }

  logger.info(`开始加载 CSV 文件: ${filePath}`);

  return new Promise((resolve, reject) => {
    const records: CSVRecord[] = [];

    fs.createReadStream(filePath)
      .pipe(parse({
        columns: true,
        skip_empty_lines: true,
        trim: true
      }))
      .on('data', (record: CSVRecord) => {
        records.push(record);
      })
      .on('end', () => {
        if (records.length === 0) {
          logger.warn('CSV 文件为空或无有效记录');
        } else {
          logger.info(`CSV 文件加载完成，共 ${records.length} 条记录`);
        }
        resolve(records);
      })
      .on('error', (error) => {
        const dataError = new DataFormatError(`CSV 解析失败: ${error.message}`, filePath, undefined);
        logger.error(dataError.toString());
        reject(dataError);
      });
  });
}

/**
 * 验证单条医嘱记录
 * @throws ValidationError 当必填字段缺失或格式错误时
 */
export function validateOrderRecord(record: CSVRecord): boolean {
  // 检查必填字段
  if (!record.patient_id || record.patient_id.trim() === '') {
    logger.warn('无效记录: patient_id 为空');
    return false;
  }
  if (!record.drug_name || record.drug_name.trim() === '') {
    logger.warn(`无效记录: drug_name 为空 (patient_id: ${record.patient_id})`);
    return false;
  }
  if (!record.department_name || record.department_name.trim() === '') {
    logger.warn(`无效记录: department_name 为空 (patient_id: ${record.patient_id})`);
    return false;
  }

  // 验证日期格式（如果提供）
  if (record.start_date) {
    const parsedDate = parseDate(record.start_date);
    if (!parsedDate) {
      logger.warn(`无效记录: start_date 格式错误 "${record.start_date}" (patient_id: ${record.patient_id})`);
      return false;
    }
  }
  if (record.end_date) {
    const parsedDate = parseDate(record.end_date);
    if (!parsedDate) {
      logger.warn(`无效记录: end_date 格式错误 "${record.end_date}" (patient_id: ${record.patient_id})`);
      return false;
    }
  }

  // 验证剂量格式（如果有）- 允许数字、单位和常见分隔符
  if (record.dosage) {
    const dosagePattern = /^[\d\s.,+\-()a-zA-Z]+$/;
    if (!dosagePattern.test(record.dosage.trim())) {
      logger.warn(`无效记录: dosage 格式错误 "${record.dosage}" (patient_id: ${record.patient_id})`);
      return false;
    }
  }

  return true;
}

/**
 * 解析日期字符串
 */
export function parseDate(dateStr: string): Date | null {
  if (!dateStr) return null;

  const formats = [
    /^(\d{4})-(\d{2})-(\d{2})$/,           // YYYY-MM-DD
    /^(\d{4})\/(\d{2})\/(\d{2})$/,          // YYYY/MM/DD
    /^(\d{2})\/(\d{2})\/(\d{4})$/,          // MM/DD/YYYY
  ];

  for (const format of formats) {
    const match = dateStr.match(format);
    if (match) {
      const date = new Date(dateStr);
      if (!isNaN(date.getTime())) {
        return date;
      }
    }
  }

  // 尝试直接解析
  const date = new Date(dateStr);
  if (!isNaN(date.getTime())) {
    return date;
  }

  return null;
}

/**
 * 将 CSV 记录转换为 PatientOrder 对象
 */
export function convertToPatientOrder(record: CSVRecord): PatientOrder | null {
  if (!validateOrderRecord(record)) {
    logger.warn(`无效的记录: ${JSON.stringify(record)}`);
    return null;
  }

  const startDate = parseDate(record.start_date);
  const endDate = parseDate(record.end_date);

  return {
    patientId: record.patient_id,
    patientName: record.patient_name,
    department: {
      id: record.department_id || '',
      name: record.department_name,
      code: record.department_id || ''
    },
    drug: {
      name: record.drug_name,
      genericName: record.generic_name || record.drug_name,
      category: '',
      dosage: record.dosage || '',
      unit: record.unit || ''
    },
    startDate: startDate || new Date(),
    endDate: endDate || new Date(),
    doctor: record.doctor || '',
    orderId: record.order_id || ''
  };
}

/**
 * 从 CSV 文件加载医嘱数据
 * @throws ValidationError 当数据为空或格式严重错误时
 */
export async function loadOrdersFromCSV(filePath: string): Promise<PatientOrder[]> {
  logger.info(`开始加载医嘱数据: ${filePath}`);

  let records: CSVRecord[];
  try {
    records = await loadCSVFile(filePath);
  } catch (error) {
    // 重新抛出文件操作错误
    throw error;
  }

  if (!records || records.length === 0) {
    const error = new ValidationError('CSV 文件无有效数据记录', 'records');
    logger.error(error.toString());
    throw error;
  }

  const orders: PatientOrder[] = [];
  let invalidCount = 0;

  for (const record of records) {
    const order = convertToPatientOrder(record);
    if (order) {
      orders.push(order);
    } else {
      invalidCount++;
    }
  }

  if (orders.length === 0) {
    const error = new ValidationError('所有医嘱记录均无效', 'records');
    logger.error(error.toString());
    throw error;
  }

  if (invalidCount > 0) {
    logger.warn(`跳过 ${invalidCount} 条无效记录`);
  }

  logger.info(`成功解析 ${orders.length} 条有效医嘱记录`);
  return orders;
}

/**
 * 按患者ID聚合医嘱
 */
export function aggregateOrdersByPatient(orders: PatientOrder[]): Map<string, PatientOrders> {
  const patientMap = new Map<string, PatientOrders>();

  for (const order of orders) {
    if (!patientMap.has(order.patientId)) {
      patientMap.set(order.patientId, {
        patientId: order.patientId,
        patientName: order.patientName,
        orders: [],
        departments: [],
        orderCount: 0
      });
    }

    const patientData = patientMap.get(order.patientId)!;
    patientData.orders.push(order);

    if (!patientData.departments.includes(order.department.name)) {
      patientData.departments.push(order.department.name);
    }
    patientData.orderCount = patientData.orders.length;
  }

  logger.info(`共识别 ${patientMap.size} 位患者`);
  return patientMap;
}

export { createLogger };
