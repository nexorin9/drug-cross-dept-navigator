/**
 * CSV 加载器单元测试
 */

import { validateOrderRecord, parseDate, aggregateOrdersByPatient } from '../src/utils/csv.loader';
import { PatientOrder } from '../src/types/order.types';

describe('CSV Loader', () => {
  describe('validateOrderRecord', () => {
    it('should return true for valid record', () => {
      const record = {
        patient_id: 'P001',
        patient_name: '张三',
        department_id: 'D01',
        department_name: '心内科',
        drug_name: '阿司匹林',
        generic_name: '阿司匹林',
        dosage: '100mg',
        unit: '片',
        start_date: '2024-01-01',
        end_date: '2024-01-07',
        doctor: '李医生',
        order_id: 'O001'
      };
      expect(validateOrderRecord(record)).toBe(true);
    });

    it('should return false when patient_id is missing', () => {
      const record = {
        patient_id: '',
        patient_name: '张三',
        department_id: 'D01',
        department_name: '心内科',
        drug_name: '阿司匹林',
        generic_name: '阿司匹林',
        dosage: '100mg',
        unit: '片',
        start_date: '2024-01-01',
        end_date: '2024-01-07',
        doctor: '李医生',
        order_id: 'O001'
      };
      expect(validateOrderRecord(record)).toBe(false);
    });

    it('should return false when drug_name is missing', () => {
      const record = {
        patient_id: 'P001',
        patient_name: '张三',
        department_id: 'D01',
        department_name: '心内科',
        drug_name: '',
        generic_name: '',
        dosage: '100mg',
        unit: '片',
        start_date: '2024-01-01',
        end_date: '2024-01-07',
        doctor: '李医生',
        order_id: 'O001'
      };
      expect(validateOrderRecord(record)).toBe(false);
    });

    it('should return false when department_name is missing', () => {
      const record = {
        patient_id: 'P001',
        patient_name: '张三',
        department_id: 'D01',
        department_name: '',
        drug_name: '阿司匹林',
        generic_name: '阿司匹林',
        dosage: '100mg',
        unit: '片',
        start_date: '2024-01-01',
        end_date: '2024-01-07',
        doctor: '李医生',
        order_id: 'O001'
      };
      expect(validateOrderRecord(record)).toBe(false);
    });
  });

  describe('parseDate', () => {
    it('should parse YYYY-MM-DD format', () => {
      const result = parseDate('2024-01-15');
      expect(result).toBeInstanceOf(Date);
      expect(result?.getFullYear()).toBe(2024);
      expect(result?.getMonth()).toBe(0); // January is 0
      expect(result?.getDate()).toBe(15);
    });

    it('should parse YYYY/MM/DD format', () => {
      const result = parseDate('2024/03/20');
      expect(result).toBeInstanceOf(Date);
      expect(result?.getFullYear()).toBe(2024);
      expect(result?.getMonth()).toBe(2); // March is 2
      expect(result?.getDate()).toBe(20);
    });

    it('should parse MM/DD/YYYY format', () => {
      const result = parseDate('12/25/2024');
      expect(result).toBeInstanceOf(Date);
      expect(result?.getFullYear()).toBe(2024);
      expect(result?.getMonth()).toBe(11); // December is 11
      expect(result?.getDate()).toBe(25);
    });

    it('should return null for invalid date string', () => {
      const result = parseDate('invalid-date');
      expect(result).toBeNull();
    });

    it('should return null for empty string', () => {
      const result = parseDate('');
      expect(result).toBeNull();
    });

    it('should return null for null/undefined input', () => {
      expect(parseDate(null as any)).toBeNull();
      expect(parseDate(undefined as any)).toBeNull();
    });
  });

  describe('aggregateOrdersByPatient', () => {
    it('should aggregate orders by patient ID', () => {
      const orders: PatientOrder[] = [
        {
          patientId: 'P001',
          patientName: '张三',
          department: { id: 'D01', name: '心内科', code: 'D01' },
          drug: { name: '阿司匹林', genericName: '阿司匹林', category: '', dosage: '100mg', unit: '片' },
          startDate: new Date('2024-01-01'),
          endDate: new Date('2024-01-07'),
          doctor: '李医生',
          orderId: 'O001'
        },
        {
          patientId: 'P001',
          patientName: '张三',
          department: { id: 'D02', name: '内分泌科', code: 'D02' },
          drug: { name: '二甲双胍', genericName: '二甲双胍', category: '', dosage: '500mg', unit: '片' },
          startDate: new Date('2024-01-03'),
          endDate: new Date('2024-01-10'),
          doctor: '王医生',
          orderId: 'O002'
        },
        {
          patientId: 'P002',
          patientName: '李四',
          department: { id: 'D01', name: '心内科', code: 'D01' },
          drug: { name: '华法林', genericName: '华法林', category: '', dosage: '5mg', unit: '片' },
          startDate: new Date('2024-01-02'),
          endDate: new Date('2024-01-09'),
          doctor: '李医生',
          orderId: 'O003'
        }
      ];

      const result = aggregateOrdersByPatient(orders);

      expect(result.size).toBe(2);

      const patient1 = result.get('P001');
      expect(patient1).toBeDefined();
      expect(patient1!.patientName).toBe('张三');
      expect(patient1!.orders.length).toBe(2);
      expect(patient1!.departments).toContain('心内科');
      expect(patient1!.departments).toContain('内分泌科');
      expect(patient1!.orderCount).toBe(2);

      const patient2 = result.get('P002');
      expect(patient2).toBeDefined();
      expect(patient2!.patientName).toBe('李四');
      expect(patient2!.orders.length).toBe(1);
      expect(patient2!.departments).toContain('心内科');
      expect(patient2!.orderCount).toBe(1);
    });

    it('should handle empty orders array', () => {
      const result = aggregateOrdersByPatient([]);
      expect(result.size).toBe(0);
    });

    it('should handle single order', () => {
      const orders: PatientOrder[] = [
        {
          patientId: 'P001',
          patientName: '张三',
          department: { id: 'D01', name: '心内科', code: 'D01' },
          drug: { name: '阿司匹林', genericName: '阿司匹林', category: '', dosage: '100mg', unit: '片' },
          startDate: new Date('2024-01-01'),
          endDate: new Date('2024-01-07'),
          doctor: '李医生',
          orderId: 'O001'
        }
      ];

      const result = aggregateOrdersByPatient(orders);

      expect(result.size).toBe(1);
      const patient = result.get('P001');
      expect(patient!.orderCount).toBe(1);
      expect(patient!.departments.length).toBe(1);
    });
  });
});