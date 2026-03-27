/**
 * LLM 服务单元测试
 */

import { LLMService } from '../src/services/llm.service';
import { RiskCase } from '../src/types/risk.types';
import { InteractionType } from '../src/types/graph.types';
import { RiskLevel } from '../src/types/risk.types';

// Mock environment
const originalEnv = process.env;

describe('LLMService', () => {
  let llmService: LLMService;

  beforeEach(() => {
    jest.resetModules();
    process.env = { ...originalEnv };
    delete process.env.LLM_API_KEY;
    delete process.env.LLM_BASE_URL;
    delete process.env.LLM_MODEL;
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  describe('checkLLMEnabled', () => {
    it('应该返回 false 当 LLM_API_KEY 未设置', () => {
      llmService = new LLMService();
      expect(llmService.checkLLMEnabled()).toBe(false);
    });

    it('应该返回 true 当 LLM_API_KEY 已设置', () => {
      process.env.LLM_API_KEY = 'test-api-key';
      llmService = new LLMService();
      expect(llmService.checkLLMEnabled()).toBe(true);
    });
  });

  describe('generateDrugSocialStory', () => {
    it('应该使用模板生成社交故事当 LLM 未启用', async () => {
      llmService = new LLMService();
      const riskCase = createMockRiskCase(RiskLevel.HIGH);

      const result = await llmService.generateDrugSocialStory(riskCase);

      expect(result).toContain('华法林');
      expect(result).toContain('阿司匹林');
      expect(result.length).toBeLessThan(500);
    });

    it('应该为高风险案例生成正确的模板消息', async () => {
      llmService = new LLMService();
      const riskCase = createMockRiskCase(RiskLevel.HIGH);

      const result = await llmService.generateDrugSocialStory(riskCase);

      expect(result).toContain('冤家');
      expect(result).toContain('严重问题');
    });

    it('应该为中风险案例生成正确的模板消息', async () => {
      llmService = new LLMService();
      const riskCase = createMockRiskCase(RiskLevel.MEDIUM);

      const result = await llmService.generateDrugSocialStory(riskCase);

      expect(result).toContain('需要留意');
    });

    it('应该为低风险案例生成正确的模板消息', async () => {
      llmService = new LLMService();
      const riskCase = createMockRiskCase(RiskLevel.LOW);

      const result = await llmService.generateDrugSocialStory(riskCase);

      expect(result).toContain('友谊');
    });
  });

  describe('generatePlainLanguageAdvice', () => {
    it('应该使用模板生成建议当 LLM 未启用', async () => {
      llmService = new LLMService();
      const riskCase = createMockRiskCase(RiskLevel.HIGH);

      const result = await llmService.generatePlainLanguageAdvice(riskCase);

      expect(result).toContain('建议');
      expect(result).toContain('主治医生');
    });

    it('应该包含风险案例的建议内容', async () => {
      llmService = new LLMService();
      const riskCase = createMockRiskCase(RiskLevel.MEDIUM);
      riskCase.suggestion = '请密切监测INR值';

      const result = await llmService.generatePlainLanguageAdvice(riskCase);

      expect(result).toContain('请密切监测INR值');
    });
  });
});

/**
 * 创建模拟风险案例
 */
function createMockRiskCase(riskLevel: RiskLevel): RiskCase {
  return {
    id: 'RC001',
    patientId: 'P001',
    patientName: '张三',
    drugA: '华法林',
    drugB: '阿司匹林',
    interactionType: InteractionType.SEVERE,
    severity: 4,
    riskLevel: riskLevel,
    departments: ['心内科', '神经内科'],
    description: '华法林与阿司匹林合用增加出血风险',
    suggestion: '如需合用，请密切监测凝血功能',
    detectedAt: new Date()
  };
}
