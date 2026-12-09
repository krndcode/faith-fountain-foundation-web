import { NextRequest, NextResponse } from "next/server";
import { getAdminUser } from "@/lib/api/admin";
import { getSql, mapSettingsRow } from "@/lib/db";
import { defaultSiteSettings } from "@/config/site-settings";
import { ALLOWED_CURRENCIES } from "@/lib/validation/donation";

export const dynamic = "force-dynamic";

export async function GET() {
  const admin = await getAdminUser();
  if (!admin) {
    return NextResponse.json(
      { error: "Administrator access required." },
      { status: 401 }
    );
  }

  const sql = getSql();
  const rows = await sql`select * from site_settings where id = 'general' limit 1`;

  if (!rows[0]) {
    return NextResponse.json({
      ...defaultSiteSettings,
      supportedCurrencies: [...defaultSiteSettings.supportedCurrencies],
    });
  }

  return NextResponse.json(mapSettingsRow(rows[0]));
}

export async function PUT(request: NextRequest) {
  const admin = await getAdminUser();
  if (!admin) {
    return NextResponse.json(
      { error: "Administrator access required." },
      { status: 401 }
    );
  }

  const body = await request.json().catch(() => null);

  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const allowed = new Set<string>(ALLOWED_CURRENCIES);
  const requested: string[] = Array.isArray(body.supportedCurrencies)
    ? body.supportedCurrencies.map(String)
    : [];
  const supportedCurrencies = requested.filter((code) => allowed.has(code));

  if (supportedCurrencies.length === 0) {
    return NextResponse.json(
      { error: "Select at least one supported currency." },
      { status: 400 }
    );
  }

  const defaultCurrency = supportedCurrencies.includes(String(body.defaultCurrency))
    ? String(body.defaultCurrency)
    : supportedCurrencies[0]!;
  const paypalMode = body.paypalMode === "live" ? "live" : "sandbox";
  const allowOnlineDonations = Boolean(body.allowOnlineDonations);
  const sql = getSql();

  const rows = await sql`
    insert into site_settings (
      id, paypal_mode, allow_online_donations, supported_currencies,
      default_currency, updated_at
    ) values (
      'general', ${paypalMode}, ${allowOnlineDonations},
      ${JSON.stringify(supportedCurrencies)}::jsonb, ${defaultCurrency}, now()
    )
    on conflict (id) do update set
      paypal_mode = excluded.paypal_mode,
      allow_online_donations = excluded.allow_online_donations,
      supported_currencies = excluded.supported_currencies,
      default_currency = excluded.default_currency,
      updated_at = now()
    returning *
  `;

  return NextResponse.json(mapSettingsRow(rows[0]!));
}
