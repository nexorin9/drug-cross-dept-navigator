/**
 * LLM 服务
 * 可选功能：使用 LLM 生成通俗易懂的药物社交报告
 */

import axios, { AxiosInstance, AxiosError } from 'axios';
import { RiskCase } from '../types/risk.types';
import { InteractionType } from '../types/graph.types';
import { createLogger } from '../utils/logger';
import { LLMError } from '../types/errors';

const logger = createLogger();

/**
 * LLM 服务类
 */
export class LLMService {
  private apiKey: string | null;
  private baseURL: string;
  private model: string;
  private enabled: boolean;
  private client: AxiosInstance | null;

  constructor() {
    this.apiKey = process.env.LLM_API_KEY || null;
    this.baseURL = process.env.LLM_BASE_URL || 'https://api.openai.com/v1';
    this.model = process.env.LLM_MODEL || 'gpt-3.5-turbo';
    this.enabled = !!this.apiKey;
    this.client = null;

    if (this.enabled) {
      this.client = axios.create({
        baseURL: this.baseURL,
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json'
        },
        timeout: 30000
      });
      logger.info('LLM 服务已启用');
    } else {
      logger.info('LLM 服务未启用（未配置 LLM_API_KEY），将使用模板生成');
    }
  }

  /**
   * 检查是否启用 LLM
   */
  checkLLMEnabled(): boolean {
    return this.enabled;
  }

  /**
   * 生成通俗药物社交故事
   */
  async generateDrugSocialStory(riskCase: RiskCase): Promise<string> {
    if (!this.enabled) {
      return this.fallbackToTemplate(riskCase);
    }

    const prompt = this.buildSocialStoryPrompt(riskCase);

    try {
      const response = await this.callLLMAPI(prompt);
      logger.info(`LLM 社交故事生成成功 (患者: ${riskCase.patientName})`);
      return response;
    } catch (error) {
      // 检查是否为不可重试的错误（如认证失败）
      if (error instanceof LLMError && !error.isRetryable) {
        logger.warn(`LLM 错误不可重试: ${error.message}，使用模板生成`);
        return this.fallbackToTemplate(riskCase);
      }
      logger.warn(`LLM 调用失败，使用模板生成: ${(error as Error).message}`);
      return this.fallbackToTemplate(riskCase);
    }
  }

  /**
   * 生成易懂建议
   */
  async generatePlainLanguageAdvice(riskCase: RiskCase): Promise<string> {
    if (!this.enabled) {
      return this.fallbackAdviceToTemplate(riskCase);
    }

    const prompt = this.buildAdvicePrompt(riskCase);

    try {
      const response = await this.callLLMAPI(prompt);
      logger.info(`LLM 建议生成成功 (患者: ${riskCase.patientName})`);
      return response;
    } catch (error) {
      // 检查是否为不可重试的错误（如认证失败）
      if (error instanceof LLMError && !error.isRetryable) {
        logger.warn(`LLM 错误不可重试: ${error.message}，使用模板生成`);
        return this.fallbackAdviceToTemplate(riskCase);
      }
      logger.warn(`LLM 调用失败，使用模板生成: ${(error as Error).message}`);
      return this.fallbackAdviceToTemplate(riskCase);
    }
  }

  /**
   * 调用 LLM API
   * @throws LLMError 当 API 调用失败时
   */
  private async callLLMAPI(prompt: string): Promise<string> {
    if (!this.client) {
      throw new LLMError('LLM client 未初始化，请检查 API Key 配置');
    }

    try {
      const response = await this.client.post('/chat/completions', {
        model: this.model,
        messages: [
          {
            role: 'system',
            content: '你是一位医院药剂科专家，用通俗易懂的语言向非专业人士解释药物相互作用。请用简洁、亲切的方式解释医学概念。'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        temperature: 0.7,
        max_tokens: 500
      });

      const content = response.data.choices[0]?.message?.content || '';
      if (!content) {
        logger.warn('LLM 返回内容为空');
      }
      return content;
    } catch (error) {
      const axiosError = error as AxiosError;

      // 判断是否为超时错误
      if (axiosError.code === 'ECONNABORTED' || axiosError.message.includes('timeout')) {
        const llmError = new LLMError('LLM API 请求超时（30秒），请稍后重试', undefined, true);
        logger.error(llmError.toString());
        throw llmError;
      }

      // 判断是否为网络错误
      if (!axiosError.response) {
        const llmError = new LLMError(`LLM API 网络错误: ${axiosError.message}`, undefined, true);
        logger.error(llmError.toString());
        throw llmError;
      }

      // HTTP 状态码错误
      const statusCode = axiosError.response.status;
      let errorMessage = `LLM API 错误 (HTTP ${statusCode})`;

      switch (statusCode) {
        case 401:
          errorMessage = 'LLM API 认证失败，请检查 API Key 是否正确';
          break;
        case 403:
          errorMessage = 'LLM API 访问被拒绝，请检查 API Key 权限';
          break;
        case 429:
          errorMessage = 'LLM API 请求过于频繁，请稍后重试';
          break;
        case 500:
        case 502:
        case 503:
          errorMessage = `LLM API 服务器错误 (HTTP ${statusCode})，请稍后重试`;
          break;
      }

      const llmError = new LLMError(errorMessage, statusCode, statusCode >= 500);
      logger.error(llmError.toString());
      throw llmError;
    }
  }

  /**
   * 构建社交故事 prompt
   */
  private buildSocialStoryPrompt(riskCase: RiskCase): string {
    return `
请用"药物社交故事"的方式，向患者解释以下药物相互作用：

患者：${riskCase.patientName}
涉及药物：${riskCase.drugA} 和 ${riskCase.drugB}
风险等级：${riskCase.riskLevel}
相互作用：${riskCase.description}

请用拟人化的方式，把这两种药比作"两个人"，解释他们在一起时为什么会产生问题，以及会带来什么后果。

要求：
1. 语言通俗易懂，适合普通患者理解
2. 避免专业术语，或对专业术语进行解释
3. 语气亲切友善
4. 控制在100字以内
`;
  }

  /**
   * 构建建议 prompt
   */
  private buildAdvicePrompt(riskCase: RiskCase): string {
    return `
作为医院药剂科专家，请为以下情况提供通俗易懂的建议：

患者：${riskCase.patientName}
涉及药物：${riskCase.drugA} 和 ${riskCase.drugB}
风险等级：${riskCase.riskLevel}
建议：${riskCase.suggestion}

请将专业建议转化为患者可以理解的行动指南：
1. 告诉患者应该注意什么
2. 告诉患者是否需要联系医生
3. 告诉患者出现什么症状需要立即就医

要求：
1. 语言通俗易懂
2. 语气关怀鼓励
3. 列出具体可操作的步骤
4. 控制在150字以内
`;
  }

  /**
   * 模板降级 - 生成社交故事
   */
  private fallbackToTemplate(riskCase: RiskCase): string {
    const riskDescriptions: { [key: string]: string } = {
      high: `注意！${riskCase.drugA}和${riskCase.drugB}是一对"冤家"，他们在一起容易产生严重问题，可能对身体造成较大伤害。`,
      medium: `${riskCase.drugA}和${riskCase.drugB}在一起时需要留意，他们可能会互相影响，产生一些不适症状。`,
      low: `${riskCase.drugA}和${riskCase.drugB}的"友谊"总体是好的，但偶尔可能会有点小摩擦。`
    };

    return riskDescriptions[riskCase.riskLevel] || riskDescriptions.low;
  }

  /**
   * 模板降级 - 生成建议
   */
  private fallbackAdviceToTemplate(riskCase: RiskCase): string {
    return `建议：${riskCase.suggestion}。如有任何不适，请及时联系您的主治医生。`;
  }
}

export default LLMService;
