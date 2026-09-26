/**
 * iFXTrades OS — Operations Controller (Phase 9 Internal Control Plane)
 * Location: /server-api/controllers/OperationsController.ts
 * 
 * Secure internal API boundary for the Operations Command Center.
 * Enforces server-side role authorization and immutability invariants.
 */

import { Request, Response } from 'express';
import { operationsService } from '../../ifx-os/engine/operations/operationsService';
import { OperatorRole } from '../../ifx-os/contracts/approval';
import { DistributionSafetyGuard } from '../../ifx-os/engine/distribution/safety/distributionSafetyGuard';

export class OperationsController {
  /**
   * Resolves operator role from authenticated user.
   */
  private static resolveOperatorRole(req: any): OperatorRole {
    const rawRole = (req.user?.role || req.headers['x-operator-role'] || 'VIEWER').toString().toUpperCase();
    if (rawRole === 'ADMIN') return 'ADMIN';
    if (rawRole === 'EDITOR') return 'EDITOR';
    if (rawRole === 'ANALYST') return 'ANALYST';
    return 'VIEWER';
  }

  /**
   * GET /api/ops/overview
   */
  static async getOverview(_req: Request, res: Response): Promise<void> {
    try {
      const data = await operationsService.getOverview();
      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json(data);
    } catch (err: any) {
      res.status(500).json({ error: 'Failed to retrieve operations overview', message: err.message });
    }
  }

  /**
   * GET /api/ops/sources
   */
  static async getSources(_req: Request, res: Response): Promise<void> {
    try {
      const data = await operationsService.getSources();
      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json(data);
    } catch (err: any) {
      res.status(500).json({ error: 'Failed to retrieve sources telemetry', message: err.message });
    }
  }

  /**
   * GET /api/ops/events
   */
  static async getEvents(req: Request, res: Response): Promise<void> {
    try {
      const category = req.query.category as string | undefined;
      const currency = req.query.currency as string | undefined;
      const minImpact = req.query.minImpact ? Number.parseFloat(req.query.minImpact as string) : undefined;
      const limit = req.query.limit ? Number.parseInt(req.query.limit as string, 10) : undefined;

      const data = await operationsService.getEvents({ category, currency, minImpact, limit });
      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json(data);
    } catch (err: any) {
      res.status(500).json({ error: 'Failed to retrieve events', message: err.message });
    }
  }

  /**
   * GET /api/ops/events/:id/lineage
   * Reconstructs complete segregated lineage: Facts strictly separated from AI Interpretation.
   */
  static async getEventLineage(req: Request, res: Response): Promise<void> {
    try {
      const eventId = req.params.id;
      if (!eventId) {
        res.status(400).json({ error: 'Event ID parameter is required' });
        return;
      }

      const data = await operationsService.getEventLineage(eventId);
      if (!data) {
        res.status(404).json({ error: `Event lineage for ${eventId} not found` });
        return;
      }

      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json(data);
    } catch (err: any) {
      res.status(500).json({ error: 'Failed to retrieve event lineage', message: err.message });
    }
  }

  /**
   * GET /api/ops/distribution
   * Returns Telegram and WhatsApp shadow candidates with exact message previews.
   */
  static async getDistribution(req: Request, res: Response): Promise<void> {
    try {
      const channel = req.query.channel as 'TELEGRAM' | 'WHATSAPP' | undefined;
      const status = req.query.status as string | undefined;
      const limit = req.query.limit ? Number.parseInt(req.query.limit as string, 10) : undefined;

      const data = await operationsService.getDistributionCandidates({ channel, status, limit });
      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json(data);
    } catch (err: any) {
      res.status(500).json({ error: 'Failed to retrieve distribution candidates', message: err.message });
    }
  }

  /**
   * GET /api/ops/approvals
   */
  static async getApprovals(req: Request, res: Response): Promise<void> {
    try {
      const status = req.query.status as any;
      const limit = req.query.limit ? Number.parseInt(req.query.limit as string, 10) : undefined;

      const data = await operationsService.getApprovalQueue({ status, limit });
      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json(data);
    } catch (err: any) {
      res.status(500).json({ error: 'Failed to retrieve approvals queue', message: err.message });
    }
  }

  /**
   * POST /api/ops/approvals/:id/review
   * Review candidate (Approve / Reject / Request Changes).
   * Enforces server-side authorization: requires EDITOR or ADMIN.
   */
  static async reviewApproval(req: any, res: Response): Promise<void> {
    try {
      const approvalId = req.params.id;
      const { action, review_reason, review_notes } = req.body;

      if (!approvalId) {
        res.status(400).json({ error: 'Approval ID parameter is required' });
        return;
      }

      if (!action || !['APPROVE', 'REJECT', 'REQUEST_CHANGES', 'CANCEL'].includes(action)) {
        res.status(400).json({ error: 'Valid action (APPROVE, REJECT, REQUEST_CHANGES, CANCEL) is required' });
        return;
      }

      const role = OperationsController.resolveOperatorRole(req);
      const reviewerId = req.user?.id || req.body.reviewer_id || 'admin_op_1';

      if (role !== 'EDITOR' && role !== 'ADMIN') {
        res.status(403).json({
          error: 'Forbidden: Insufficient role clearance. Review actions require EDITOR or ADMIN role.',
          user_role: role
        });
        return;
      }

      const updated = await operationsService.reviewCandidate(approvalId, {
        action,
        reviewer_id: reviewerId,
        reviewer_role: role,
        review_reason,
        review_notes
      });

      res.status(200).json({
        success: true,
        message: `Candidate review executed: ${action}`,
        approval: updated,
        shadow_enforcement: 'LIVE_GATE_LOCKED'
      });
    } catch (err: any) {
      res.status(400).json({
        error: 'Candidate review failed',
        code: err.code || 'REVIEW_FAILED',
        message: err.message
      });
    }
  }

  /**
   * GET /api/ops/cost
   */
  static async getCost(_req: Request, res: Response): Promise<void> {
    try {
      const data = await operationsService.getCostUsage();
      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json(data);
    } catch (err: any) {
      res.status(500).json({ error: 'Failed to retrieve cost accounting', message: err.message });
    }
  }

  /**
   * GET /api/ops/health
   */
  static async getHealth(_req: Request, res: Response): Promise<void> {
    try {
      const data = await operationsService.getSystemHealth();
      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json(data);
    } catch (err: any) {
      res.status(500).json({ error: 'Failed to retrieve system health', message: err.message });
    }
  }

  /**
   * GET /api/ops/alerts
   */
  static async getAlerts(req: Request, res: Response): Promise<void> {
    try {
      const acknowledged = req.query.acknowledged ? req.query.acknowledged === 'true' : undefined;
      const severity = req.query.severity as string | undefined;

      const data = await operationsService.getAlerts({ acknowledged, severity });
      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json(data);
    } catch (err: any) {
      res.status(500).json({ error: 'Failed to retrieve system alerts', message: err.message });
    }
  }

  /**
   * POST /api/ops/alerts/:id/ack
   */
  static async acknowledgeAlert(req: Request, res: Response): Promise<void> {
    try {
      const alertId = req.params.id;
      if (!alertId) {
        res.status(400).json({ error: 'Alert ID parameter is required' });
        return;
      }

      await operationsService.acknowledgeAlert(alertId);
      res.status(200).json({ success: true, message: 'Alert acknowledged' });
    } catch (err: any) {
      res.status(500).json({ error: 'Failed to acknowledge alert', message: err.message });
    }
  }

  /**
   * GET /api/ops/audit
   */
  static async getAudit(req: Request, res: Response): Promise<void> {
    try {
      const correlationId = req.query.correlationId as string | undefined;
      const actorId = req.query.actorId as string | undefined;
      const limit = req.query.limit ? Number.parseInt(req.query.limit as string, 10) : undefined;

      const data = await operationsService.getAuditLog({ correlationId, actorId, limit });
      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json(data);
    } catch (err: any) {
      res.status(500).json({ error: 'Failed to retrieve audit log', message: err.message });
    }
  }

  /**
   * POST /api/ops/emergency/kill-switch
   * Toggle emergency global kill switch.
   * Enforces server-side authorization: requires ADMIN role only.
   */
  static async setKillSwitch(req: any, res: Response): Promise<void> {
    try {
      const { active, reason } = req.body;
      if (typeof active !== 'boolean') {
        res.status(400).json({ error: 'Boolean "active" parameter is required' });
        return;
      }

      const role = OperationsController.resolveOperatorRole(req);
      if (role !== 'ADMIN') {
        res.status(403).json({
          error: 'Forbidden: Global Kill Switch modification requires ADMIN role.',
          user_role: role
        });
        return;
      }

      const actorId = req.user?.id || req.body.actor_id || 'admin_op_1';
      await operationsService.setGlobalKillSwitch(active, actorId, role, reason || 'Operator toggle via Command Center');

      res.status(200).json({
        success: true,
        global_kill_switch_active: active,
        message: `Global Kill Switch state updated to: ${active ? 'ACTIVE (ARMED)' : 'DEACTIVATED'}`
      });
    } catch (err: any) {
      res.status(400).json({ error: 'Failed to set kill switch', message: err.message });
    }
  }

  /**
   * POST /api/ops/pipeline/trigger
   * Enqueues distribution jobs into the durable queue (Phase 11).
   * Returns enqueued job IDs — actual processing happens asynchronously via JobWorker.
   */
  static async triggerPipeline(req: Request, res: Response): Promise<void> {
    try {
      const sampleEventId = req.body.event_id;
      const result = await operationsService.triggerPipelineRun(sampleEventId);
      res.status(200).json({
        success: true,
        message: 'Distribution jobs enqueued for durable execution (SHADOW mode). Zero external sends.',
        event_id: result.event_id,
        enqueued_job_ids: result.enqueued,
        enqueued_count: result.enqueued.length
      });
    } catch (err: any) {
      res.status(500).json({ error: 'Failed to trigger pipeline', message: err.message });
    }
  }
}
