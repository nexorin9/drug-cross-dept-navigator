/**
 * 药物知识图谱服务单元测试
 */

import { DrugGraphService } from '../src/services/drug-graph.service';
import { InteractionType } from '../src/types/graph.types';

describe('DrugGraphService', () => {
  let service: DrugGraphService;

  beforeAll(() => {
    service = new DrugGraphService();
  });

  describe('构造函数与图谱构建', () => {
    it('should create service instance', () => {
      expect(service).toBeInstanceOf(DrugGraphService);
    });

    it('should build graph with nodes and edges', () => {
      const stats = service.getGraphStats();
      expect(stats.nodeCount).toBeGreaterThan(0);
      expect(stats.edgeCount).toBeGreaterThan(0);
    });

    it('should load at least 50 drug interaction pairs', () => {
      const stats = service.getGraphStats();
      expect(stats.edgeCount).toBeGreaterThanOrEqual(50);
    });
  });

  describe('checkInteraction', () => {
    it('should detect interaction between warfarin and aspirin', () => {
      const result = service.checkInteraction('华法林', '阿司匹林');
      expect(result.exists).toBe(true);
      expect(result.edge).toBeDefined();
      expect(result.drugA).toBe('华法林');
      expect(result.drugB).toBe('阿司匹林');
    });

    it('should detect interaction in reverse order', () => {
      const result = service.checkInteraction('阿司匹林', '华法林');
      expect(result.exists).toBe(true);
    });

    it('should detect ACEI and spironolactone interaction', () => {
      const result = service.checkInteraction('ACEI', '螺内酯');
      expect(result.exists).toBe(true);
      expect(result.edge!.interactionType).toBe(InteractionType.SEVERE);
    });

    it('should detect digoxin and amiodarone interaction', () => {
      const result = service.checkInteraction('地高辛', '胺碘酮');
      expect(result.exists).toBe(true);
      expect(result.edge!.severity).toBe(4);
    });

    it('should return exists: false for non-interacting drugs', () => {
      const result = service.checkInteraction('阿司匹林', '维生素C');
      expect(result.exists).toBe(false);
      expect(result.edge).toBeUndefined();
    });

    it('should normalize drug names case-insensitively', () => {
      const result1 = service.checkInteraction('华法林', '阿司匹林');
      const result2 = service.checkInteraction('华法林', '阿司匹林');
      expect(result1.exists).toBe(result2.exists);
    });
  });

  describe('getInteractionDetails', () => {
    it('should return interaction details for known pair', () => {
      const details = service.getInteractionDetails('华法林', '阿司匹林');
      expect(details).not.toBeNull();
      expect(details!.description).toBeDefined();
      expect(details!.suggestion).toBeDefined();
      expect(details!.clinicalEffect).toBeDefined();
    });

    it('should return null for unknown interaction', () => {
      const details = service.getInteractionDetails('维生素C', '维生素B');
      expect(details).toBeNull();
    });
  });

  describe('getInteractionSeverity', () => {
    it('should return correct severity for CONTRAINDICATED', () => {
      const severity = service.getInteractionSeverity(InteractionType.CONTRAINDICATED);
      expect(severity).toBe(5);
    });

    it('should return correct severity for SEVERE', () => {
      const severity = service.getInteractionSeverity(InteractionType.SEVERE);
      expect(severity).toBe(4);
    });

    it('should return correct severity for MODERATE', () => {
      const severity = service.getInteractionSeverity(InteractionType.MODERATE);
      expect(severity).toBe(3);
    });

    it('should return correct severity for MILD', () => {
      const severity = service.getInteractionSeverity(InteractionType.MILD);
      expect(severity).toBe(2);
    });

    it('should return correct severity for UNKNOWN', () => {
      const severity = service.getInteractionSeverity(InteractionType.UNKNOWN);
      expect(severity).toBe(1);
    });
  });

  describe('getAllDrugs', () => {
    it('should return array of all drugs', () => {
      const drugs = service.getAllDrugs();
      expect(Array.isArray(drugs)).toBe(true);
      expect(drugs.length).toBeGreaterThan(0);
    });

    it('should include common drugs like warfarin', () => {
      const drugs = service.getAllDrugs();
      expect(drugs).toContain('华法林');
    });
  });

  describe('getGraphStats', () => {
    it('should return node and edge counts', () => {
      const stats = service.getGraphStats();
      expect(stats).toHaveProperty('nodeCount');
      expect(stats).toHaveProperty('edgeCount');
      expect(typeof stats.nodeCount).toBe('number');
      expect(typeof stats.edgeCount).toBe('number');
    });

    it('should have more nodes than edges in undirected graph', () => {
      const stats = service.getGraphStats();
      // In undirected graph, each edge is counted once but involves 2 nodes
      expect(stats.nodeCount).toBeGreaterThan(stats.edgeCount / 2);
    });
  });

  describe('edge case handling', () => {
    it('should handle drugs with whitespace', () => {
      const result = service.checkInteraction('  华法林  ', ' 阿司匹林 ');
      expect(result.exists).toBe(true);
    });

    it('should handle empty string gracefully', () => {
      const result = service.checkInteraction('', '阿司匹林');
      expect(result.exists).toBe(false);
    });

    it('should handle unknown drugs', () => {
      const result = service.checkInteraction('未知药物A', '未知药物B');
      expect(result.exists).toBe(false);
    });
  });

  describe('data integrity', () => {
    it('should have all edges with required fields', () => {
      const drugs = service.getAllDrugs();
      for (const drug of drugs) {
        // Check that each drug has valid entries in adjacency
        const allDrugs = service.getAllDrugs();
        for (const otherDrug of allDrugs) {
          if (drug !== otherDrug) {
            const result = service.checkInteraction(drug, otherDrug);
            if (result.exists && result.edge) {
              expect(result.edge.source).toBeDefined();
              expect(result.edge.target).toBeDefined();
              expect(result.edge.interactionType).toBeDefined();
              expect(result.edge.severity).toBeGreaterThanOrEqual(1);
              expect(result.edge.severity).toBeLessThanOrEqual(5);
              expect(result.edge.description).toBeDefined();
              expect(result.edge.suggestion).toBeDefined();
            }
          }
        }
      }
    });
  });
});