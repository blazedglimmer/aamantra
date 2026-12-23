// Transactional email templates (English UI, L3). Plain, accessible HTML with a text alternative.
// Content carries no invitation text beyond what the recipient already owns.
import { escapeHtml as esc } from "../../modules/rendering/html.ts";

export type Email = { to: string; subject: string; html: string; text: string; tag: string };

function layout(title: string, bodyHtml: string) {
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(title)}</title></head>`
    + `<body style="margin:0;background:#f6f1e9;font-family:Arial,Helvetica,sans-serif;color:#2a1a16">`
    + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">`
    + `<table role="presentation" width="100%" style="max-width:520px;background:#ffffff;border-radius:12px;padding:32px" cellpadding="0" cellspacing="0"><tr><td>`
    + `<p style="margin:0 0 24px;font:700 18px Georgia,serif;color:#7a1f5c;letter-spacing:.04em">Aamantra</p>${bodyHtml}`
    + `<p style="margin:32px 0 0;font-size:12px;color:#8a7a72">You received this because of activity on your Aamantra account. If this wasn't you, you can ignore this email.</p>`
    + `</td></tr></table></td></tr></table></body></html>`;
}

const btn = (href: string, label: string) => `<p style="margin:24px 0"><a href="${esc(href)}" style="display:inline-block;background:#7a1f5c;color:#ffffff;text-decoration:none;padding:12px 22px;border-radius:999px;font-weight:700">${esc(label)}</a></p>`;

export function signInCode(to: string, code: string): Email {
  return {
    to, tag: "auth.otp", subject: `${code} is your Aamantra sign-in code`,
    html: layout("Your sign-in code", `<h1 style="font:400 24px Georgia,serif;margin:0 0 12px">Your sign-in code</h1><p>Enter this code to sign in. It expires in 10 minutes.</p><p style="font:700 32px/1.2 'Courier New',monospace;letter-spacing:.3em;margin:20px 0">${esc(code)}</p><p>Never share this code. Aamantra will never ask you for it.</p>`),
    text: `Your Aamantra sign-in code is ${code}. It expires in 10 minutes. Never share this code.`,
  };
}

export function adminReviewNeeded(to: string, appUrl: string, celebrationId: string): Email {
  return {
    to, tag: "admin.review", subject: "An invitation is waiting for approval",
    html: layout("Approval needed", `<h1 style="font:400 22px Georgia,serif;margin:0 0 12px">An invitation is waiting for approval</h1><p>A creator submitted an invitation for review.</p>${btn(`${appUrl}/admin/review/${celebrationId}`, "Open the review queue")}`),
    text: `An invitation is waiting for approval: ${appUrl}/admin/review/${celebrationId}`,
  };
}

export function invitationApproved(to: string, shareUrl: string, dashboardUrl: string): Email {
  return {
    to, tag: "publish.approved", subject: "Your invitation is live",
    html: layout("Your invitation is live", `<h1 style="font:400 22px Georgia,serif;margin:0 0 12px">Your invitation is live</h1><p>It has been approved and guests can now open it.</p><p style="word-break:break-all"><a href="${esc(shareUrl)}">${esc(shareUrl)}</a></p>${btn(dashboardUrl, "Share and download")}`),
    text: `Your invitation is live: ${shareUrl}\nShare and download: ${dashboardUrl}`,
  };
}

// A web address typed into the reason stays readable but is not a link: messages only ever link to us.
export function invitationRejected(to: string, reasonText: string, editUrl: string): Email {
  const reason = reasonText.replace(/https?:\/\//gi, "");
  return {
    to, tag: "publish.rejected", subject: "Your invitation needs a change before it can go live",
    html: layout("A change is needed", `<h1 style="font:400 22px Georgia,serif;margin:0 0 12px">A change is needed</h1><p>We couldn't approve your invitation yet.</p><p style="background:#f6f1e9;border-radius:8px;padding:12px 16px">${esc(reason)}</p><p>You can edit it and submit it again. Your draft downloads still work in the meantime.</p>${btn(editUrl, "Edit and resubmit")}`),
    text: `We couldn't approve your invitation yet: ${reason}\nEdit and resubmit: ${editUrl}`,
  };
}

export function invitationTakenDown(to: string, reasonText: string): Email {
  return {
    to, tag: "admin.takedown", subject: "Your invitation has been taken offline",
    html: layout("Invitation taken offline", `<h1 style="font:400 22px Georgia,serif;margin:0 0 12px">Your invitation has been taken offline</h1><p>${esc(reasonText)}</p><p>If you believe this is a mistake, reply to this email to reach our grievance contact.</p>`),
    text: `Your invitation has been taken offline. ${reasonText}\nIf you believe this is a mistake, reply to this email.`,
  };
}

export function accountDeletionScheduled(to: string, restoreUrl: string): Email {
  return {
    to, tag: "account.delete", subject: "Your Aamantra account will be deleted in 30 days",
    html: layout("Account deletion scheduled", `<h1 style="font:400 22px Georgia,serif;margin:0 0 12px">Your account will be deleted in 30 days</h1><p>Your invitations are now offline. If you change your mind, sign in within 30 days to restore your account.</p>${btn(restoreUrl, "Sign in to restore")}`),
    text: `Your Aamantra account will be deleted in 30 days. Sign in within 30 days to restore it: ${restoreUrl}`,
  };
}

export function submissionReceived(to: string, shareUrl: string): Email {
  return {
    to, tag: "publish.submitted", subject: "We received your invitation for review",
    html: layout("Submitted for review", `<h1 style="font:400 22px Georgia,serif;margin:0 0 12px">We received your invitation</h1><p>Our team checks every invitation before guests can open it. We will email you when it is live, usually within a day.</p><p>Your draft downloads keep working in the meantime.</p>${btn(shareUrl, "See its status")}`),
    text: `We received your invitation for review. We will email you when it is live, usually within a day.\nSee its status: ${shareUrl}`,
  };
}

export function invitationRestored(to: string, shareUrl: string): Email {
  return {
    to, tag: "admin.takedown_lift", subject: "Your invitation can be published again",
    html: layout("Invitation restored", `<h1 style="font:400 22px Georgia,serif;margin:0 0 12px">Your invitation can be published again</h1><p>Our team reviewed it again and lifted the restriction. It is offline until you choose to bring it back.</p>${btn(shareUrl, "Open your invitation")}`),
    text: `Your invitation can be published again. It is offline until you bring it back: ${shareUrl}`,
  };
}
