/**
 * HTML 报告生成服务
 * 使用 ECharts 生成可视化风险报告
 */

import * as fs from 'fs';
import * as path from 'path';
import { RiskCase, RiskLevel, CrossDeptPatient } from '../types/risk.types';
import { createLogger } from '../utils/logger';
import { FileOperationError } from '../types/errors';

const logger = createLogger();

/**
 * 报告生成服务类
 */
export class ReportService {
  private riskCases: RiskCase[];
  private crossDeptPatients: CrossDeptPatient[];
  private summary: any;

  constructor() {
    this.riskCases = [];
    this.crossDeptPatients = [];
    this.summary = {};
  }

  /**
   * 设置风险案例数据
   */
  setRiskData(riskCases: RiskCase[], crossDeptPatients: CrossDeptPatient[], summary: any): void {
    this.riskCases = riskCases;
    this.crossDeptPatients = crossDeptPatients;
    this.summary = summary;
  }

  /**
   * 生成药物网络图配置
   */
  generateDrugNetworkChart(): any {
    const drugNodes: any[] = [];
    const drugLinks: any[] = [];
    const drugSet = new Set<string>();

    // 收集所有相关药物
    for (const rc of this.riskCases) {
      drugSet.add(rc.drugA);
      drugSet.add(rc.drugB);
    }

    // 创建节点
    let nodeIndex = 0;
    for (const drug of drugSet) {
      const riskCount = this.riskCases.filter(
        rc => rc.drugA === drug || rc.drugB === drug
      ).length;

      drugNodes.push({
        name: drug,
        symbolSize: Math.min(30 + riskCount * 5, 80),
        category: riskCount > 2 ? 0 : riskCount > 0 ? 1 : 2
      });
      nodeIndex++;
    }

    // 创建边
    for (const rc of this.riskCases) {
      drugLinks.push({
        source: rc.drugA,
        target: rc.drugB,
        lineStyle: {
          color: this.getRiskColor(rc.riskLevel),
          width: rc.severity
        },
        label: {
          show: true,
          formatter: `${rc.severity}级`
        }
      });
    }

    return {
      nodes: drugNodes,
      links: drugLinks,
      categories: [
        { name: '高风险药物' },
        { name: '中风险药物' },
        { name: '低风险药物' }
      ]
    };
  }

  /**
   * 生成风险热力图
   */
  generateRiskHeatmap(): any {
    const drugs = [...new Set([
      ...this.riskCases.map(rc => rc.drugA),
      ...this.riskCases.map(rc => rc.drugB)
    ])].sort();

    const data: number[][] = [];

    for (let i = 0; i < drugs.length; i++) {
      for (let j = 0; j < drugs.length; j++) {
        if (i !== j) {
          const rc = this.riskCases.find(
            r => (r.drugA === drugs[i] && r.drugB === drugs[j]) ||
                 (r.drugA === drugs[j] && r.drugB === drugs[i])
          );
          if (rc) {
            data.push([i, j, rc.severity]);
          }
        }
      }
    }

    return {
      drugs: drugs,
      data: data
    };
  }

  /**
   * 生成风险分布饼图
   */
  generateRiskDistributionChart(): any {
    const highRisk = this.riskCases.filter(rc => rc.riskLevel === RiskLevel.HIGH).length;
    const mediumRisk = this.riskCases.filter(rc => rc.riskLevel === RiskLevel.MEDIUM).length;
    const lowRisk = this.riskCases.filter(rc => rc.riskLevel === RiskLevel.LOW).length;

    return {
      data: [
        { name: '高风险', value: highRisk, itemStyle: { color: '#e74c3c' } },
        { name: '中风险', value: mediumRisk, itemStyle: { color: '#f39c12' } },
        { name: '低风险', value: lowRisk, itemStyle: { color: '#3498db' } }
      ]
    };
  }

  /**
   * 生成风险详情表格
   */
  generateRiskTable(): any[] {
    return this.riskCases.map(rc => ({
      patientName: rc.patientName,
      drugA: rc.drugA,
      drugB: rc.drugB,
      severity: rc.severity,
      riskLevel: rc.riskLevel,
      departments: rc.departments.join(', '),
      description: rc.description,
      suggestion: rc.suggestion
    }));
  }

  /**
   * 获取风险等级对应颜色
   */
  private getRiskColor(riskLevel: RiskLevel): string {
    switch (riskLevel) {
      case RiskLevel.HIGH: return '#e74c3c';
      case RiskLevel.MEDIUM: return '#f39c12';
      case RiskLevel.LOW: return '#3498db';
      default: return '#95a5a6';
    }
  }

  /**
   * 渲染完整 HTML 报告
   */
  renderHTMLReport(): string {
    const networkData = this.generateDrugNetworkChart();
    const heatmapData = this.generateRiskHeatmap();
    const distributionData = this.generateRiskDistributionChart();
    const riskTable = this.generateRiskTable();

    return `
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>药物跨科社交网络导航仪 - 风险报告</title>
  <script src="https://cdn.jsdelivr.net/npm/echarts@5.4.3/dist/echarts.min.js"></script>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
      background: #f5f7fa;
      padding: 20px;
    }
    .container { max-width: 1400px; margin: 0 auto; }
    .header {
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      color: white;
      padding: 30px;
      border-radius: 10px;
      margin-bottom: 20px;
    }
    .header h1 { font-size: 28px; margin-bottom: 10px; }
    .header p { opacity: 0.9; }
    .summary-cards {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
      gap: 15px;
      margin-bottom: 20px;
    }
    .card {
      background: white;
      padding: 20px;
      border-radius: 10px;
      box-shadow: 0 2px 10px rgba(0,0,0,0.1);
    }
    .card h3 { color: #666; font-size: 14px; margin-bottom: 10px; }
    .card .value { font-size: 32px; font-weight: bold; color: #333; }
    .card.high .value { color: #e74c3c; }
    .card.medium .value { color: #f39c12; }
    .card.low .value { color: #3498db; }
    .charts-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(500px, 1fr));
      gap: 20px;
      margin-bottom: 20px;
    }
    .chart-container {
      background: white;
      padding: 20px;
      border-radius: 10px;
      box-shadow: 0 2px 10px rgba(0,0,0,0.1);
    }
    .chart-container h2 {
      font-size: 18px;
      color: #333;
      margin-bottom: 15px;
      padding-bottom: 10px;
      border-bottom: 2px solid #f0f0f0;
    }
    .chart { height: 400px; }
    table {
      width: 100%;
      border-collapse: collapse;
    }
    th, td {
      padding: 12px;
      text-align: left;
      border-bottom: 1px solid #eee;
    }
    th {
      background: #f8f9fa;
      font-weight: 600;
      color: #333;
    }
    tr:hover { background: #f8f9fa; }
    .risk-badge {
      display: inline-block;
      padding: 4px 12px;
      border-radius: 20px;
      font-size: 12px;
      font-weight: 600;
    }
    .risk-high { background: #ffeaea; color: #e74c3c; }
    .risk-medium { background: #fff4e5; color: #f39c12; }
    .risk-low { background: #e8f4fd; color: #3498db; }
    .footer {
      text-align: center;
      color: #999;
      margin-top: 30px;
      padding: 20px;
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>💊 药物跨科社交网络导航仪</h1>
      <p>生成时间: ${new Date().toLocaleString('zh-CN')}</p>
      <p>跨科室患者: ${this.crossDeptPatients.length} 位 | 风险案例: ${this.riskCases.length} 个</p>
    </div>

    <div class="summary-cards">
      <div class="card">
        <h3>风险案例总数</h3>
        <div class="value">${this.summary.total || 0}</div>
      </div>
      <div class="card high">
        <h3>高风险案例</h3>
        <div class="value">${this.summary.highRisk || 0}</div>
      </div>
      <div class="card medium">
        <h3>中风险案例</h3>
        <div class="value">${this.summary.mediumRisk || 0}</div>
      </div>
      <div class="card low">
        <h3>低风险案例</h3>
        <div class="value">${this.summary.lowRisk || 0}</div>
      </div>
    </div>

    <div class="charts-grid">
      <div class="chart-container">
        <h2>🔗 药物相互作用网络</h2>
        <div id="networkChart" class="chart"></div>
      </div>
      <div class="chart-container">
        <h2>📊 风险分布</h2>
        <div id="distributionChart" class="chart"></div>
      </div>
    </div>

    <div class="charts-grid">
      <div class="chart-container">
        <h2>🔥 风险热力图</h2>
        <div id="heatmapChart" class="chart"></div>
      </div>
    </div>

    <div class="chart-container">
      <h2>⚠️ 风险详情列表</h2>
      <table>
        <thead>
          <tr>
            <th>患者</th>
            <th>药物A</th>
            <th>药物B</th>
            <th>严重程度</th>
            <th>风险等级</th>
            <th>涉及科室</th>
            <th>相互作用描述</th>
            <th>处理建议</th>
          </tr>
        </thead>
        <tbody>
          ${riskTable.map(row => `
          <tr>
            <td>${row.patientName}</td>
            <td>${row.drugA}</td>
            <td>${row.drugB}</td>
            <td>${row.severity}级</td>
            <td><span class="risk-badge risk-${row.riskLevel}">${row.riskLevel}</span></td>
            <td>${row.departments}</td>
            <td>${row.description}</td>
            <td>${row.suggestion}</td>
          </tr>
          `).join('')}
        </tbody>
      </table>
    </div>

    <div class="footer">
      <p>药物跨科社交网络导航仪 v1.0.0 | 仅供参考，请以临床判断为准</p>
    </div>
  </div>

  <script>
    // 初始化图表
    const networkChart = echarts.init(document.getElementById('networkChart'));
    const distributionChart = echarts.init(document.getElementById('distributionChart'));
    const heatmapChart = echarts.init(document.getElementById('heatmapChart'));

    // 热力图数据
    const heatmapData = ${JSON.stringify(heatmapData)};

    // 药物网络图
    networkChart.setOption({
      tooltip: {
        trigger: 'item',
        formatter: '{b}'
      },
      legend: {
        data: ['高风险药物', '中风险药物', '低风险药物']
      },
      series: [{
        type: 'graph',
        layout: 'force',
        symbolSize: 50,
        roam: true,
        label: { show: true, position: 'bottom', fontSize: 12 },
        edgeSymbol: ['circle', 'arrow'],
        edgeSymbolSize: [4, 10],
        data: ${JSON.stringify(networkData.nodes)},
        links: ${JSON.stringify(networkData.links)},
        categories: ${JSON.stringify(networkData.categories)},
        lineStyle: { curveness: 0.3 },
        force: {
          repulsion: 200,
          edgeLength: [50, 200],
          layoutAnimation: true
        }
      }]
    });

    // 风险分布饼图
    distributionChart.setOption({
      tooltip: { trigger: 'item', formatter: '{b}: {c} ({d}%)' },
      legend: { bottom: 10, left: 'center' },
      series: [{
        type: 'pie',
        radius: ['40%', '70%'],
        avoidLabelOverlap: false,
        itemStyle: { borderRadius: 10, borderColor: '#fff', borderWidth: 2 },
        label: { show: true, formatter: '{b}: {c}' },
        data: ${JSON.stringify(distributionData.data)}
      }]
    });

    // 风险热力图
    heatmapChart.setOption({
      tooltip: {
        position: 'top',
        formatter: function(params) {
          return params.data[2] + '级风险';
        }
      },
      grid: {
        left: '3%',
        right: '10%',
        bottom: '3%',
        top: '10%',
        containLabel: true
      },
      xAxis: {
        type: 'category',
        data: heatmapData.drugs,
        splitArea: { show: true },
        axisLabel: { rotate: 45, interval: 0 }
      },
      yAxis: {
        type: 'category',
        data: heatmapData.drugs,
        splitArea: { show: true },
        axisLabel: { interval: 0 }
      },
      visualMap: {
        min: 0,
        max: 5,
        calculable: true,
        orient: 'horizontal',
        left: 'center',
        bottom: '0%',
        inRange: {
          color: ['#50a3ba', '#eac736', '#d94e5d']
        }
      },
      series: [{
        type: 'heatmap',
        data: heatmapData.data,
        label: { show: true, formatter: function(params) { return params.data[2]; } },
        emphasis: {
          itemStyle: {
            shadowBlur: 10,
            shadowColor: 'rgba(0, 0, 0, 0.5)'
          }
        }
      }]
    });

    // 响应式
    window.addEventListener('resize', () => {
      networkChart.resize();
      distributionChart.resize();
      heatmapChart.resize();
    });
  </script>
</body>
</html>`;
  }

  /**
   * 保存 HTML 报告到文件
   * @throws FileOperationError 当文件写入失败时
   */
  saveReport(outputPath: string): void {
    // 验证输出路径
    if (!outputPath || outputPath.trim() === '') {
      const error = new FileOperationError('输出文件路径不能为空', 'write', outputPath);
      logger.error(error.toString());
      throw error;
    }

    // 验证文件扩展名
    if (!outputPath.toLowerCase().endsWith('.html')) {
      logger.warn(`输出文件扩展名不是 .html: ${outputPath}，将自动添加 .html 扩展名`);
      outputPath = outputPath + '.html';
    }

    // 确保输出目录存在
    const outputDir = path.dirname(outputPath);
    try {
      if (!fs.existsSync(outputDir)) {
        fs.mkdirSync(outputDir, { recursive: true });
        logger.info(`创建输出目录: ${outputDir}`);
      }
    } catch (error) {
      const err = new FileOperationError(`无法创建输出目录: ${(error as Error).message}`, 'write', outputPath);
      logger.error(err.toString());
      throw err;
    }

    const html = this.renderHTMLReport();

    try {
      fs.writeFileSync(outputPath, html, 'utf-8');
      logger.info(`报告已保存至: ${outputPath}`);
    } catch (error) {
      const err = new FileOperationError(`报告写入失败: ${(error as Error).message}`, 'write', outputPath);
      logger.error(err.toString());
      throw err;
    }
  }
}

export default ReportService;
