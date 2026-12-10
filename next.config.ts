import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin();

function getBffOrigin(): string {
  const endpoint = process.env.NEXT_PUBLIC_CHAT_BFF_ENDPOINT;
  if (!endpoint) return "";
  try {
    return new URL(endpoint).origin;
  } catch {
    return "";
  }
}

function getPythonBackendOrigin(): string {
  const url = process.env.NEXT_PUBLIC_PYTHON_BACKEND_URL;
  if (!url) return "";
  try {
    return new URL(url).origin;
  } catch {
    return "";
  }
}

const bffOrigin = getBffOrigin();
const pythonOrigin = getPythonBackendOrigin();
// Portal do cliente (EDI-133): SDK do Facebook e janela do Embedded Signup da Meta.
const facebookScriptSrc = "https://connect.facebook.net";
const facebookFrameSrc = "https://www.facebook.com https://web.facebook.com https://staticxx.facebook.com";
// Portal do cliente (EDI-139): busca do endereço pelo CEP na aba Assinatura.
const viaCepOrigin = "https://viacep.com.br";
// Google Analytics 4 (EDI-147): o gtag.js é carregado em
// src/app/[locale]/layout.tsx. Sem estes domínios o próprio CSP bloqueia o
// script e o site não coleta nada.
const googleTagScriptSrc = "https://www.googletagmanager.com";
const googleAnalyticsConnectSrc =
  "https://www.google-analytics.com https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com";
const googleAnalyticsImgSrc =
  "https://*.google-analytics.com https://*.googletagmanager.com";
const connectSrc = [
  "'self'",
  bffOrigin,
  pythonOrigin,
  "https://graph.facebook.com https://www.facebook.com",
  viaCepOrigin,
  googleAnalyticsConnectSrc,
]
  .filter(Boolean)
  .join(" ");

const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' 'unsafe-eval' ${facebookScriptSrc} ${googleTagScriptSrc}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: https://*.facebook.com https://*.fbcdn.net ${googleAnalyticsImgSrc}`,
  "media-src 'self' blob:",
  "font-src 'self' data:",
  `connect-src ${connectSrc}`,
  `frame-src ${facebookFrameSrc}`,
  "frame-ancestors 'none'",
].join("; ");

const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          {
            key: "Content-Security-Policy",
            value: contentSecurityPolicy,
          },
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "X-Frame-Options",
            value: "DENY",
          },
        ],
      },
    ];
  },
};

export default withNextIntl(nextConfig);
