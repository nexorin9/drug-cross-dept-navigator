/**
 * serve 命令
 * 启动本地 HTTP 服务器预览报告
 */

import { Command } from 'commander';
import * as http from 'http';
import * as fs from 'fs';
import * as path from 'path';
import { createLogger } from '../utils/logger';

const logger = createLogger();

export function serveCommand(program: Command): void {
  program
    .command('serve')
    .description(`
启动本地HTTP服务器预览报告。

使用示例：
  $ drug-navigator serve -f output/report.html
  $ drug-navigator serve --file output/report.html --port 8080
  $ drug-navigator serve -f output/report.html -p 3001

访问地址：
  启动后自动打开浏览器访问 http://localhost:<端口>
  如需其他设备访问，使用本机IP地址（如 http://192.168.1.100:3000）`)
    .requiredOption('-f, --file <file>', '要预览的HTML报告文件路径')
    .option('-p, --port <port>', '服务器端口', '3000')
    .action((options) => {
      const port = parseInt(options.port) || 3000;
      const filePath = path.resolve(options.file);

      // 检查文件是否存在
      if (!fs.existsSync(filePath)) {
        logger.error(`文件不存在: ${filePath}`);
        process.exit(1);
      }

      // 创建 HTTP 服务器
      const server = http.createServer((req, res) => {
        // 设置 CORS
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

        if (req.method === 'OPTIONS') {
          res.writeHead(200);
          res.end();
          return;
        }

        // 读取并发送文件
        try {
          const content = fs.readFileSync(filePath, 'utf-8');
          const ext = path.extname(filePath).toLowerCase();

          const contentTypes: { [key: string]: string } = {
            '.html': 'text/html; charset=utf-8',
            '.css': 'text/css',
            '.js': 'application/javascript',
            '.json': 'application/json',
            '.png': 'image/png',
            '.jpg': 'image/jpeg',
            '.gif': 'image/gif',
            '.svg': 'image/svg+xml'
          };

          const contentType = contentTypes[ext] || 'application/octet-stream';
          res.writeHead(200, { 'Content-Type': contentType });
          res.end(content);
        } catch (error) {
          logger.error('读取文件失败:', error);
          res.writeHead(500);
          res.end('Server Error');
        }
      });

      // 启动服务器
      server.listen(port, () => {
        console.log(`
╔══════════════════════════════════════════════════════════════╗
║              HTTP 服务器已启动                              ║
╠══════════════════════════════════════════════════════════════╣
║  报告地址: http://localhost:${port}                            ║
║  文件路径: ${filePath.slice(-40).padStart(40)}  ║
╠══════════════════════════════════════════════════════════════╣
║  按 Ctrl+C 停止服务器                                        ║
╚══════════════════════════════════════════════════════════════╝
        `);

        // 自动打开浏览器（Windows）
        const { exec } = require('child_process');
        exec(`start http://localhost:${port}`, (err: any) => {
          if (err) {
            logger.warn('自动打开浏览器失败，请手动访问');
          }
        });
      });

      server.on('error', (error: any) => {
        if (error.code === 'EADDRINUSE') {
          logger.error(`端口 ${port} 已被占用，请使用其他端口`);
        } else {
          logger.error('服务器错误:', error);
        }
        process.exit(1);
      });
    });
}

export { serveCommand as default };
