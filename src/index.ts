#!/usr/bin/env node

/**
 * Drug Cross-Dept Navigator
 * 药物跨科社交网络导航仪
 *
 * 构建药物相互作用知识图谱，聚合患者全院医嘱数据，
 * 检测跨科室开药风险，用通俗易懂的方式生成药物社交报告。
 */

import { program } from 'commander';
import { analyzeCommand } from './commands/analyze.command';
import { serveCommand } from './commands/serve.command';
import { createLogger } from './utils/logger';

const logger = createLogger();

// 配置 CLI 程序
program
  .name('drug-cross-dept-navigator')
  .description('药物跨科社交网络导航仪 - 检测跨科室用药风险')
  .version('1.0.0');

// 注册命令
analyzeCommand(program);
serveCommand(program);

// 全局错误处理
process.on('uncaughtException', (error) => {
  logger.error('未捕获的异常:', error);
  process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
  logger.error('未处理的 Promise 拒绝:', reason);
  process.exit(1);
});

// 解析命令行参数
program.parse(process.argv);

// 输出欢迎信息
if (process.argv.length === 2) {
  console.log(`
╔══════════════════════════════════════════════════════════════╗
║          药物跨科社交网络导航仪 v1.0.0                        ║
║                                                              ║
║  检测跨科室用药风险，生成通俗易懂的药物社交报告               ║
║                                                              ║
║  使用示例:                                                   ║
║    npm run analyze -- --input data/sample-orders.csv        ║
║    npm run serve -- --port 3000                              ║
║                                                              ║
║  查看帮助:                                                    ║
║    npm run analyze -- --help                                 ║
║    npm run serve -- --help                                  ║
╚══════════════════════════════════════════════════════════════╝
  `);
}

export { program, logger };
