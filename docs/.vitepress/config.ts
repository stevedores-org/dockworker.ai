import { defineConfig } from 'vitepress'

export default defineConfig({
  title: "Dockworker.ai",
  description: "Multi-cloud orchestration and container packaging platform for AI workloads using Nix and APKO",
  base: "/",
  ignoreDeadLinks: true,
  themeConfig: {
    logo: "/logo.png",
    nav: [
      { text: 'Home', link: '/' },
      { text: 'Architecture', link: '/ARCHITECTURE_HYBRID_APKO_NIX' },
      { text: 'DNS & TLS', link: '/DNS' }
    ],
    sidebar: [
      {
        text: 'Overview',
        items: [
          { text: 'Introduction', link: '/README' },
          { text: 'Architecture & Engines', link: '/ARCHITECTURE_HYBRID_APKO_NIX' },
          { text: 'GAR & AMD64 Builds', link: '/GAR_AMD64_BUILD' }
        ]
      },
      {
        text: 'Operations',
        items: [
          { text: 'DNS Configuration', link: '/DNS' },
          { text: 'TLS / SSL Setup', link: '/TLS_SETUP' },
          { text: 'Monitoring & Alerting', link: '/MONITORING' },
          { text: 'Outage Runbook', link: '/OUTAGE_RUNBOOK' }
        ]
      },
      {
        text: 'Design Decisions (ADR)',
        items: [
          { text: 'ADR 001: Hybrid APKO + Nix', link: '/adr/001-hybrid-apko-nix-engines' }
        ]
      }
    ],
    socialLinks: [
      { icon: 'github', link: 'https://github.com/stevedores-org/dockworker.ai' }
    ],
    footer: {
      message: 'Released under the Apache 2.0 License.',
      copyright: 'Copyright © 2026 Stevedores Community'
    }
  }
})
