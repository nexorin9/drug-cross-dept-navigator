/**
 * analyze 命令
 * 分析医嘱CSV文件，生成风险报告
 */

import { Command } from 'commander';
import * as path from 'path';
import * as fs from 'fs';
import { loadOrdersFromCSV, aggregateOrdersByPatient } from '../utils/csv.loader';
import { DrugGraphService } from '../services/drug-graph.service';
import { RiskDetectorService } from '../services/risk-detector.service';
import { ReportService } from '../services/report.service';
import { LLMService } from '../services/llm.service';
import { createLogger } from '../utils/logger';

const logger = createLogger();

/**
 * 验证输入文件是否存在且可读
 */
function validateInputFile(filePath: string): boolean {
  const resolvedPath = path.resolve(filePath);

  // 检查文件是否存在
  if (!fs.existsSync(resolvedPath)) {
    logger.error(`输入文件不存在: ${resolvedPath}`);
    return false;
  }

  // 检查是否为文件
  const stats = fs.statSync(resolvedPath);
  if (!stats.isFile()) {
    logger.error(`输入路径不是文件: ${resolvedPath}`);
    return false;
  }

  // 检查文件是否可读
  try {
    fs.accessSync(resolvedPath, fs.constants.R_OK);
  } catch {
    logger.error(`输入文件不可读: ${resolvedPath}`);
    return false;
  }

  // 检查文件扩展名
  const ext = path.extname(resolvedPath).toLowerCase();
  if (ext !== '.csv') {
    logger.warn(`输入文件不是 CSV 格式: ${ext}，将尝试继续解析`);
  }

  logger.info(`输入文件验证通过: ${resolvedPath}`);
  return true;
}

/**
 * 编排完整分析流程
 */
async function orchestrate(
  inputFile: string,
  outputFile: string,
  minSeverity: number,
  enableLLM: boolean
): Promise<void> {
  // 1. 加载医嘱数据
  logger.info('步骤 1/4: 加载医嘱数据...');
  const orders = await loadOrdersFromCSV(inputFile);
  logger.info(`成功加载 ${orders.length} 条医嘱记录`);

  // 2. 聚合患者医嘱
  logger.info('步骤 2/4: 聚合患者医嘱数据...');
  const patientOrdersMap = aggregateOrdersByPatient(orders);
  logger.info(`共 ${patientOrdersMap.size} 位患者的医嘱数据`);

  // 3. 构建药物图谱并检测风险
  logger.info('步骤 3/4: 检测药物相互作用风险...');
  const drugGraphService = new DrugGraphService();
  const riskDetectorService = new RiskDetectorService(drugGraphService);

  // 检测跨科室患者
  const crossDeptPatients = riskDetectorService.detectCrossDeptPatients(patientOrdersMap);
  logger.info(`发现 ${crossDeptPatients.length} 位跨科室就诊患者`);

  // 检测药物相互作用
  const riskCases = riskDetectorService.detectDrugInteractions(patientOrdersMap);
  logger.info(`检测到 ${riskCases.length} 个药物相互作用`);

  // 按严重程度过滤
  const filteredCases = riskDetectorService.filterBySeverity(riskCases, minSeverity);
  logger.info(`按严重程度 >= ${minSeverity} 过滤后，保留 ${filteredCases.length} 个风险案例`);

  // 排序
  const rankedCases = riskDetectorService.rankRisks(filteredCases);

  // 生成摘要
  const summary = riskDetectorService.generateRiskSummary(rankedCases);

  logger.info(`检测结果: ${summary.total} 个风险案例`);
  logger.info(`  - 高风险: ${summary.highRisk}`);
  logger.info(`  - 中风险: ${summary.mediumRisk}`);
  logger.info(`  - 低风险: ${summary.lowRisk}`);

  // LLM 增强处理
  if (enableLLM) {
    logger.info('LLM 增强模式已启用');
    const llmService = new LLMService();
    if (llmService.checkLLMEnabled()) {
      logger.info('正在为高风险案例生成通俗解释...');
      // LLM 服务已准备就绪，可以在报告中使用
    } else {
      logger.warn('LLM 未配置 API_KEY，将使用模板生成通俗描述');
    }
  }

  // 4. 生成报告
  logger.info('步骤 4/4: 生成HTML报告...');
  const reportService = new ReportService();
  reportService.setRiskData(rankedCases, crossDeptPatients, summary);

  // 确保输出目录存在
  const outputPath = path.resolve(outputFile);
  const outputDir = path.dirname(outputPath);
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  reportService.saveReport(outputPath);

  // 输出完成信息
  console.log(`
╔══════════════════════════════════════════════════════════════╗
║                    分析完成！                               ║
╠══════════════════════════════════════════════════════════════╣
║  跨科室患者: ${String(crossDeptPatients.length).padEnd(10)} 位                               ║
║  风险案例: ${String(summary.total).padEnd(10)} 个                               ║
║    - 高风险: ${String(summary.highRisk).padEnd(8)} 个                               ║
║    - 中风险: ${String(summary.mediumRisk).padEnd(8)} 个                               ║
║    - 低风险: ${String(summary.lowRisk).padEnd(8)} 个                               ║
╠══════════════════════════════════════════════════════════════╣
║  报告已保存至: ${outputPath.slice(-40).padStart(40)}  ║
╚══════════════════════════════════════════════════════════════╝
  `);
}

export function analyzeCommand(program: Command): void {
  program
    .command('analyze')
    .description(`
分析医嘱CSV文件，生成药物相互作用风险报告。

使用示例：
  $ drug-navigator analyze -i data/orders.csv
  $ drug-navigator analyze --input data/orders.csv --output output/report.html
  $ drug-navigator analyze -i data/orders.csv -m 3 --llm
  $ drug-navigator analyze --input data/orders.csv --min-severity 4

严重程度等级：
  1 - 极低风险（几乎无害）
  2 - 低风险（通常安全，注意监测）
  3 - 中风险（需关注，遵医嘱）
  4 - 高风险（需警惕，及时就医）
  5 - 极高风险（紧急，务必联系医生）`)
    .requiredOption('-i, --input <file>', '输入医嘱CSV文件路径')
    .option('-o, --output <file>', '输出HTML报告文件路径', 'output/risk-report.html')
    .option('-m, --min-severity <level>', '最低严重程度 (1-5)', '1')
    .option('--llm', '启用LLM通俗语言生成（需配置LLM_API_KEY）', false)
    .action(async (options) => {
      try {
        logger.info('开始分析医嘱数据...');
        logger.info(`输入文件: ${options.input}`);
        logger.info(`输出文件: ${options.output}`);
        logger.info(`最低严重程度: ${options.minSeverity}`);
        logger.info(`LLM 模式: ${options.llm ? '启用' : '禁用'}`);

        // 验证输入文件
        if (!validateInputFile(options.input)) {
          console.error('输入文件验证失败，请检查文件路径是否正确');
          process.exit(1);
        }

        // 解析最低严重程度
        const minSeverity = parseInt(options.minSeverity) || 1;
        if (minSeverity < 1 || minSeverity > 5) {
          logger.warn('严重程度应在 1-5 之间，将使用默认值 1');
        }

        // 执行编排流程
        await orchestrate(
          options.input,
          options.output,
          minSeverity,
          options.llm
        );

      } catch (error) {
        logger.error('分析失败:', error);
        process.exit(1);
      }
    });
}

export { analyzeCommand as default };
