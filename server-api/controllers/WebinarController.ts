/**
 * IFXTrades — Published webinar catalogue and registration controller.
 * Only database-published events are exposed; no synthetic events or sponsors.
 */

import { Request, Response } from "express";
import { supabaseAdmin } from "../utils/supabase";
import { logger } from "../config";

export class WebinarController {
  static async getWebinars(_req: Request, res: Response): Promise<void> {
    try {
      const { data, error } = await supabaseAdmin
        .from("webinar_events")
        .select("id, title, slug, summary, speaker_name, speaker_role, speaker_image_url, cover_image_url, sponsor_broker_name, sponsor_deal_id, co_brand_name, co_brand_logo_url, co_brand_banner_url, scheduled_at, stream_or_join_url, recording_url, duration_minutes, event_status, price_amount, currency, is_paid, capacity, is_published, registration_open, learning_points, agenda, about_content")
        .eq("is_published", true)
        .order("scheduled_at", { ascending: true });

      if (error) {
        logger.error({ err: error }, "Could not load published webinar events");
        res.status(503).json({
          success: false,
          data: [],
          error: "The webinar schedule is temporarily unavailable.",
          meta: {}
        });
        return;
      }

      res.status(200).json({
        success: true,
        data: data || [],
        error: null,
        meta: { count: data?.length || 0, source: "webinar_events" }
      });
    } catch (err) {
      logger.error({ err }, "Unhandled error in WebinarController.getWebinars");
      res.status(500).json({
        success: false,
        data: [],
        error: "Unable to load the webinar schedule.",
        meta: {}
      });
    }
  }

  static async registerWebinar(req: Request, res: Response): Promise<void> {
    try {
      const webinarIdOrSlug = typeof req.params.id === "string" ? req.params.id.trim() : "";
      const body = req.body || {};
      const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";

      if (!webinarIdOrSlug) {
        res.status(400).json({ success: false, data: null, error: "A webinar ID is required.", meta: {} });
        return;
      }
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        res.status(400).json({ success: false, data: null, error: "Valid email address is required.", meta: {} });
        return;
      }

      // Resolve only an event that an editor has actually published.
      let eventQuery = supabaseAdmin
        .from("webinar_events")
        .select("id, title, slug, summary, speaker_name, sponsor_broker_name, sponsor_deal_id, scheduled_at, stream_or_join_url, is_published, registration_open, event_status, is_paid")
        .eq("is_published", true);

      let webinarResult;
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(webinarIdOrSlug);
      webinarResult = isUuid
        ? await eventQuery.eq("id", webinarIdOrSlug).maybeSingle()
        : await eventQuery.eq("slug", webinarIdOrSlug).maybeSingle();

      if (webinarResult.error) {
        logger.error({ err: webinarResult.error }, "Could not resolve webinar for registration");
        res.status(503).json({ success: false, data: null, error: "The webinar could not be checked. Please try again.", meta: {} });
        return;
      }

      const webinar = webinarResult.data;
      if (!webinar) {
        res.status(404).json({ success: false, data: null, error: "This webinar is not currently published or registration is unavailable.", meta: {} });
        return;
      }
      if (webinar.is_published !== true) {
        res.status(404).json({ success: false, data: null, error: "This event is not publicly available.", meta: {} });
        return;
      }
      if (webinar.is_paid === true) {
        res.status(402).json({ success: false, data: null, error: "This is a paid event. Complete the organiser's payment process before registration.", meta: {} });
        return;
      }
      if (webinar.registration_open === false || webinar.event_status === "past" || webinar.event_status === "draft") {
        res.status(409).json({ success: false, data: null, error: "Registration is closed for this event.", meta: {} });
        return;
      }

      const fullName = typeof body.full_name === "string" && body.full_name.trim()
        ? body.full_name.trim().slice(0, 120)
        : email.split("@")[0];
      const telegramHandle = typeof body.telegram_handle === "string"
        ? body.telegram_handle.trim().slice(0, 80)
        : null;
      const allowedSegments = ["forex", "crypto", "indices", "algo", "ib"];
      const tradingSegment = allowedSegments.includes(body.trading_segment) ? body.trading_segment : "forex";
      const attribution = {
        utm_source: typeof body.utm_source === "string" ? body.utm_source : null,
        utm_campaign: typeof body.utm_campaign === "string" ? body.utm_campaign : null,
        utm_medium: typeof body.utm_medium === "string" ? body.utm_medium : null,
        ref: typeof body.ref === "string" ? body.ref : null
      };

      // CRM is supplementary. A failure to create a CRM contact must not fabricate
      // a registration or prevent the durable webinar registration record.
      let contactId: string | null = null;
      try {
        const existing = await supabaseAdmin
          .from("crm_leads_contacts")
          .select("id, metadata_json")
          .eq("email", email)
          .maybeSingle();

        if (!existing.error && existing.data?.id) {
          contactId = existing.data.id;
          await supabaseAdmin
            .from("crm_leads_contacts")
            .update({
              phone_or_telegram: telegramHandle || undefined,
              metadata_json: {
                ...(existing.data.metadata_json || {}),
                registered_webinar_id: webinar.id,
                registered_webinar_title: webinar.title,
                ...attribution,
                registered_at: new Date().toISOString()
              },
              updated_at: new Date().toISOString()
            })
            .eq("id", contactId);
        } else if (!existing.error) {
          const adminUser = await supabaseAdmin
            .from("users")
            .select("id")
            .eq("role", "admin")
            .limit(1)
            .maybeSingle();

          if (adminUser.data?.id) {
            const insertedContact = await supabaseAdmin
              .from("crm_leads_contacts")
              .insert([{
                owner_id: adminUser.data.id,
                name: fullName,
                email,
                phone_or_telegram: telegramHandle,
                source: "webinar",
                segment: tradingSegment === "ib" ? "ib_partner" : "trader",
                stage: "qualified",
                status: "active",
                notes: `Registered for webinar: ${webinar.title}`,
                metadata_json: {
                  registered_webinar_id: webinar.id,
                  registered_webinar_title: webinar.title,
                  ...attribution,
                  registered_at: new Date().toISOString()
                }
              }])
              .select("id")
              .single();

            if (!insertedContact.error) contactId = insertedContact.data?.id || null;
          }
        }
      } catch (crmError) {
        logger.warn({ err: crmError }, "CRM contact sync skipped for webinar registration");
      }

      const registration = await supabaseAdmin
        .from("webinar_registrations")
        .upsert([{
          webinar_id: webinar.id,
          contact_id: contactId,
          full_name: fullName,
          email,
          telegram_handle: telegramHandle,
          trading_segment: tradingSegment,
          attended: false,
          metadata_json: {
            sponsor_broker: webinar.sponsor_broker_name || null,
            sponsor_deal_id: webinar.sponsor_deal_id || null,
            ...attribution
          }
        }], { onConflict: "webinar_id,email" })
        .select("id")
        .single();

      if (registration.error || !registration.data?.id) {
        logger.error({ err: registration.error }, "Webinar registration was not persisted");
        res.status(503).json({
          success: false,
          data: null,
          error: "Your registration could not be saved. Please try again.",
          meta: {}
        });
        return;
      }

      res.status(200).json({
        success: true,
        data: {
          registration_id: registration.data.id,
          webinar_id: webinar.id,
          webinar_title: webinar.title,
          scheduled_at: webinar.scheduled_at,
          sponsor_broker_name: webinar.sponsor_broker_name || null,
          stream_or_join_url: webinar.stream_or_join_url || null,
          attendee_email: email,
          status: "registered"
        },
        error: null,
        meta: {
          message: "Your registration details have been saved. No calendar invitation or email has been sent automatically."
        }
      });
    } catch (err) {
      logger.error({ err }, "Unhandled error in WebinarController.registerWebinar");
      res.status(500).json({
        success: false,
        data: null,
        error: "Unable to save your webinar registration.",
        meta: {}
      });
    }
  }
}
