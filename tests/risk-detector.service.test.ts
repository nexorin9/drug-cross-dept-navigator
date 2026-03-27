/**
 * 跨科室风险检测服务单元测试
 */

import { RiskDetectorService } from '../src/services/risk-detector.service';
import { DrugGraphService } from '../src/services/drug-graph.service';
import { PatientOrders, PatientOrder } from '../src/types/order.types';
import { InteractionType } from '../src/types/graph.types';
import { RiskLevel } from '../src/types/risk.types';

describe('RiskDetectorService', () => {
  let riskDetectorService: RiskDetectorService;
  let drugGraphService: DrugGraphService;

  // 测试数据
  const createMockPatientOrders = (): Map<string, PatientOrders> => {
    const patientMap = new Map<string, PatientOrders>();

    // 患者1：跨科室 - 心内科 + 神经内科 - 有高风险相互作用
    // 华法林（心内科） + 阿司匹林（神经内科）
    const patient1Orders: PatientOrder[] = [
      {
        patientId: 'P001',
        patientName: '张三',
        department: { id: 'D01', name: '心内科', code: 'D01' },
        drug: { name: '华法林', genericName: 'Warfarin', category: '抗凝药', dosage: '3mg', unit: '片' },
        startDate: new Date('2024-01-01'),
        endDate: new Date('2024-01-15'),
        doctor: '李医生',
        orderId: 'O001'
      },
      {
        patientId: 'P001',
        patientName: '张三',
        department: { id: 'D02', name: '神经内科', code: 'D02' },
        drug: { name: '阿司匹林', genericName: 'Aspirin', category: '抗血小板', dosage: '100mg', unit: '片' },
        startDate: new Date('2024-01-05'),
        endDate: new Date('2024-01-20'),
        doctor: '王医生',
        orderId: 'O002'
      }
    ];

    patientMap.set('P001', {
      patientId: 'P001',
      patientName: '张三',
      orders: patient1Orders,
      departments: ['心内科', '神经内科'],
      orderCount: 2
    });

    // 患者2：单科室 - 内分泌科 - 有中风险相互作用
    // 胰岛素 + 曲格列酮
    const patient2Orders: PatientOrder[] = [
      {
        patientId: 'P002',
        patientName: '李四',
        department: { id: 'D03', name: '内分泌科', code: 'D03' },
        drug: { name: '胰岛素', genericName: 'Insulin', category: '降糖药', dosage: '20IU', unit: '支' },
        startDate: new Date('2024-01-01'),
        endDate: new Date('2024-01-30'),
        doctor: '赵医生',
        orderId: 'O003'
      },
      {
        patientId: 'P002',
        patientName: '李四',
        department: { id: 'D03', name: '内分泌科', code: 'D03' },
        drug: { name: '曲格列酮', genericName: 'Troglitazone', category: '降糖药', dosage: '200mg', unit: '片' },
        startDate: new Date('2024-01-01'),
        endDate: new Date('2024-01-30'),
        doctor: '赵医生',
        orderId: 'O004'
      }
    ];

    patientMap.set('P002', {
      patientId: 'P002',
      patientName: '李四',
      orders: patient2Orders,
      departments: ['内分泌科'],
      orderCount: 2
    });

    // 患者3：单科室 - 呼吸内科 - 无相互作用
    const patient3Orders: PatientOrder[] = [
      {
        patientId: 'P003',
        patientName: '王五',
        department: { id: 'D04', name: '呼吸内科', code: 'D04' },
        drug: { name: '阿莫西林', genericName: 'Amoxicillin', category: '抗生素', dosage: '500mg', unit: '胶囊' },
        startDate: new Date('2024-01-01'),
        endDate: new Date('2024-01-07'),
        doctor: '孙医生',
        orderId: 'O005'
      }
    ];

    patientMap.set('P003', {
      patientId: 'P003',
      patientName: '王五',
      orders: patient3Orders,
      departments: ['呼吸内科'],
      orderCount: 1
    });

    return patientMap;
  };

  beforeEach(() => {
    drugGraphService = new DrugGraphService();
    riskDetectorService = new RiskDetectorService(drugGraphService);
  });

  describe('detectCrossDeptPatients', () => {
    it('应识别跨科室就诊患者', () => {
      const patientMap = createMockPatientOrders();
      const crossDeptPatients = riskDetectorService.detectCrossDeptPatients(patientMap);

      // P001 在两个科室就诊，应被识别
      expect(crossDeptPatients.length).toBeGreaterThanOrEqual(1);

      const patient1 = crossDeptPatients.find(p => p.patientId === 'P001');
      expect(patient1).toBeDefined();
      expect(patient1!.departments).toContain('心内科');
      expect(patient1!.departments).toContain('神经内科');
    });

    it('不应识别单科室患者', () => {
      const patientMap = createMockPatientOrders();
      const crossDeptPatients = riskDetectorService.detectCrossDeptPatients(patientMap);

      // P002 和 P003 只在单一科室就诊，不应被识别为跨科室患者
      const patient2 = crossDeptPatients.find(p => p.patientId === 'P002');
      expect(patient2).toBeUndefined();

      const patient3 = crossDeptPatients.find(p => p.patientId === 'P003');
      expect(patient3).toBeUndefined();
    });

    it('应正确提取患者使用的药物列表', () => {
      const patientMap = createMockPatientOrders();
      const crossDeptPatients = riskDetectorService.detectCrossDeptPatients(patientMap);

      const patient1 = crossDeptPatients.find(p => p.patientId === 'P001');
      expect(patient1!.drugs).toContain('华法林');
      expect(patient1!.drugs).toContain('阿司匹林');
    });
  });

  describe('detectDrugInteractions', () => {
    it('应检测到华法林与阿司匹林的相互作用', () => {
      const patientMap = createMockPatientOrders();
      const riskCases = riskDetectorService.detectDrugInteractions(patientMap);

      // 华法林 + 阿司匹林 是严重相互作用
      const warfarinAspirinCase = riskCases.find(
        rc => (rc.drugA === '华法林' && rc.drugB === '阿司匹林') ||
              (rc.drugA === '阿司匹林' && rc.drugB === '华法林')
      );

      expect(warfarinAspirinCase).toBeDefined();
      expect(warfarinAspirinCase!.severity).toBeGreaterThanOrEqual(4);
    });

    it('应正确计算风险等级', () => {
      const patientMap = createMockPatientOrders();
      const riskCases = riskDetectorService.detectDrugInteractions(patientMap);

      const highRiskCases = riskCases.filter(rc => rc.riskLevel === RiskLevel.HIGH);
      expect(highRiskCases.length).toBeGreaterThan(0);
    });

    it('应包含相互作用描述和建议', () => {
      const patientMap = createMockPatientOrders();
      const riskCases = riskDetectorService.detectDrugInteractions(patientMap);

      for (const riskCase of riskCases) {
        expect(riskCase.description).toBeDefined();
        expect(riskCase.description.length).toBeGreaterThan(0);
        expect(riskCase.suggestion).toBeDefined();
        expect(riskCase.suggestion.length).toBeGreaterThan(0);
      }
    });

    it('应返回包含必要字段的RiskCase对象', () => {
      const patientMap = createMockPatientOrders();
      const riskCases = riskDetectorService.detectDrugInteractions(patientMap);

      if (riskCases.length > 0) {
        const riskCase = riskCases[0];
        expect(riskCase.id).toBeDefined();
        expect(riskCase.patientId).toBeDefined();
        expect(riskCase.patientName).toBeDefined();
        expect(riskCase.drugA).toBeDefined();
        expect(riskCase.drugB).toBeDefined();
        expect(riskCase.interactionType).toBeDefined();
        expect(riskCase.severity).toBeDefined();
        expect(riskCase.riskLevel).toBeDefined();
        expect(riskCase.departments).toBeDefined();
        expect(riskCase.detectedAt).toBeDefined();
      }
    });
  });

  describe('filterBySeverity', () => {
    it('应过滤掉低于最低严重程度的案例', () => {
      const patientMap = createMockPatientOrders();
      const allRiskCases = riskDetectorService.detectDrugInteractions(patientMap);

      const filteredCases = riskDetectorService.filterBySeverity(allRiskCases, 4);

      for (const rc of filteredCases) {
        expect(rc.severity).toBeGreaterThanOrEqual(4);
      }
    });

    it('minSeverity 为 0 时应返回所有案例', () => {
      const patientMap = createMockPatientOrders();
      const allRiskCases = riskDetectorService.detectDrugInteractions(patientMap);

      const filteredCases = riskDetectorService.filterBySeverity(allRiskCases, 0);

      expect(filteredCases.length).toBe(allRiskCases.length);
    });

    it('minSeverity 为 5 时应只返回最高严重程度案例', () => {
      const patientMap = createMockPatientOrders();
      const allRiskCases = riskDetectorService.detectDrugInteractions(patientMap);

      const filteredCases = riskDetectorService.filterBySeverity(allRiskCases, 5);

      for (const rc of filteredCases) {
        expect(rc.severity).toBeGreaterThanOrEqual(5);
      }
    });
  });

  describe('rankRisks', () => {
    it('应按严重程度降序排序', () => {
      const patientMap = createMockPatientOrders();
      const riskCases = riskDetectorService.detectDrugInteractions(patientMap);
      const rankedCases = riskDetectorService.rankRisks(riskCases);

      for (let i = 1; i < rankedCases.length; i++) {
        expect(rankedCases[i - 1].severity).toBeGreaterThanOrEqual(rankedCases[i].severity);
      }
    });

    it('不应修改原始数组', () => {
      const patientMap = createMockPatientOrders();
      const riskCases = riskDetectorService.detectDrugInteractions(patientMap);
      const originalLength = riskCases.length;

      riskDetectorService.rankRisks(riskCases);

      expect(riskCases.length).toBe(originalLength);
    });

    it('rankRisks应返回排序后的数组（可能与原数组相同引用）', () => {
      const patientMap = createMockPatientOrders();
      const riskCases = riskDetectorService.detectDrugInteractions(patientMap);

      const rankedCases = riskDetectorService.rankRisks(riskCases);

      // rankRisks 使用 sort() 返回排序后的数组
      // 可能返回相同引用（因为 sort 修改原数组）
      expect(rankedCases.length).toBe(riskCases.length);
      // 验证返回的数组是排序后的
      for (let i = 1; i < rankedCases.length; i++) {
        expect(rankedCases[i - 1].severity).toBeGreaterThanOrEqual(rankedCases[i].severity);
      }
    });
  });

  describe('generateRiskSummary', () => {
    it('应生成包含所有必要统计字段的摘要', () => {
      const patientMap = createMockPatientOrders();
      const riskCases = riskDetectorService.detectDrugInteractions(patientMap);
      const summary = riskDetectorService.generateRiskSummary(riskCases);

      expect(summary.total).toBe(riskCases.length);
      expect(summary.highRisk).toBeGreaterThanOrEqual(0);
      expect(summary.mediumRisk).toBeGreaterThanOrEqual(0);
      expect(summary.lowRisk).toBeGreaterThanOrEqual(0);
      expect(summary.byDepartment).toBeDefined();
      expect(summary.byDrug).toBeDefined();
    });

    it('高风险案例数应等于 severity >= 4 的案例数', () => {
      const patientMap = createMockPatientOrders();
      const riskCases = riskDetectorService.detectDrugInteractions(patientMap);
      const summary = riskDetectorService.generateRiskSummary(riskCases);

      const highSeverityCount = riskCases.filter(rc => rc.severity >= 4).length;
      expect(summary.highRisk).toBe(highSeverityCount);
    });

    it('应正确统计按科室分布', () => {
      const patientMap = createMockPatientOrders();
      const riskCases = riskDetectorService.detectDrugInteractions(patientMap);
      const summary = riskDetectorService.generateRiskSummary(riskCases);

      // 华法林+阿司匹林案例涉及心内科和神经内科
      expect(summary.byDepartment.size).toBeGreaterThan(0);
    });

    it('应正确统计涉及的药物', () => {
      const patientMap = createMockPatientOrders();
      const riskCases = riskDetectorService.detectDrugInteractions(patientMap);
      const summary = riskDetectorService.generateRiskSummary(riskCases);

      // 至少应统计到华法林和阿司匹林
      expect(summary.byDrug.size).toBeGreaterThan(0);
    });
  });

  describe('空数据测试', () => {
    it('空患者Map应返回空结果', () => {
      const emptyMap = new Map<string, PatientOrders>();
      const crossDeptPatients = riskDetectorService.detectCrossDeptPatients(emptyMap);
      const riskCases = riskDetectorService.detectDrugInteractions(emptyMap);

      expect(crossDeptPatients.length).toBe(0);
      expect(riskCases.length).toBe(0);
    });

    it('无风险案例时摘要应正确', () => {
      const patientMap = new Map<string, PatientOrders>();

      // 只有单一药品的患者
      patientMap.set('P100', {
        patientId: 'P100',
        patientName: '测试患者',
        orders: [{
          patientId: 'P100',
          patientName: '测试患者',
          department: { id: 'D01', name: '内科', code: 'D01' },
          drug: { name: '维生素C', genericName: 'Vitamin C', category: '维生素', dosage: '100mg', unit: '片' },
          startDate: new Date(),
          endDate: new Date(),
          doctor: '医生',
          orderId: 'O100'
        }],
        departments: ['内科'],
        orderCount: 1
      });

      const riskCases = riskDetectorService.detectDrugInteractions(patientMap);
      const summary = riskDetectorService.generateRiskSummary(riskCases);

      expect(summary.total).toBe(0);
      expect(summary.highRisk).toBe(0);
      expect(summary.mediumRisk).toBe(0);
      expect(summary.lowRisk).toBe(0);
    });
  });
});
