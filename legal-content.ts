/**
 * Legal Content Constants
 */

export const PRIVACY_POLICY_CONTENT = `# Privacy Policy

**Last Updated**: January 7, 2026

## 1. Introduction

StevedoresAI Inc. ("we", "our", or "us") is committed to protecting your privacy. This Privacy Policy explains how we collect, use, disclose, and safeguard your information when you use our AI-powered Retrieval-Augmented Generation (RAG) service ("Service").

Please read this privacy policy carefully. If you do not agree with the terms of this privacy policy, please do not access the Service.

## 2. Information We Collect

### 2.1 Information You Provide

When you use the Service, we collect the following information that you directly provide:

- **Query Content**: The text prompts, questions, and inputs you submit to our AI models
- **Contact Information**: Name and email address if you submit an inquiry through our contact form
- **Feedback**: Any feedback, comments, or suggestions you provide about the Service
- **Gmail Integration (Optional)**: If you enable the "Agentic Triage" feature, we request access to:
  - \`gmail.readonly\`: To read email headers and body for summarization and triage
  - \`gmail.send\`: To draft replies on your behalf (only upon explicit user approval)

  We only process essential email data required for the triage task. Raw email data is **never** used for training our LLMs.

### 2.2 Automatically Collected Information

When you access the Service, we automatically collect certain technical information:

- **IP Address**: Your device's Internet Protocol (IP) address (collected by Cloudflare AI Gateway)
- **Timestamps**: Date and time of your requests and interactions
- **Browser Information**: Browser type, version, and user agent string
- **Device Information**: Device type, operating system, and screen resolution
- **Usage Patterns**: Pages visited, features used, and interaction frequency
- **Performance Metrics**: Request latency, response times, and error rates

### 2.3 Cookies and Tracking Technologies

We use minimal cookies and tracking technologies for essential Service functionality. These are primarily session cookies required for authentication and routing through Cloudflare's infrastructure. We do not use third-party advertising cookies or cross-site tracking.

## 3. How We Use Your Information

We use the collected information for the following purposes:

- **Service Delivery**: To process your queries through AI models and return generated responses
- **Performance Optimization**: To cache frequently requested content in Cloudflare KV/R2 for faster response times
- **Analytics**: To understand usage patterns and improve Service performance through Cloudflare AI Gateway analytics
- **Security**: To detect, prevent, and respond to security incidents, abuse, and fraudulent activity
- **Service Improvement**: To develop new features and improve existing functionality
- **Communication**: To respond to your inquiries and provide customer support
- **Compliance**: To comply with legal obligations and enforce our Terms of Service

## 4. Data Storage and Retention

### 4.1 Cloudflare KV (Key-Value Storage)

We use Cloudflare KV to cache AI responses for performance optimization:

- **What is Stored**: Query hashes (not full query text) and associated AI-generated responses
- **Purpose**: To serve repeated queries faster without re-invoking AI models
- **Retention**: Cached data expires automatically after 7 days of inactivity
- **Location**: Distributed globally across Cloudflare's edge network

### 4.2 Cloudflare R2 (Object Storage)

We may use Cloudflare R2 for longer-term data storage related to RAG functionality:

- **What is Stored**: Indexed document embeddings and metadata (if you upload documents for RAG)
- **Purpose**: To enable retrieval-augmented generation with your custom knowledge base
- **Retention**: Data is retained until you explicitly delete it or terminate your account
- **Location**: Cloudflare's global object storage infrastructure

### 4.3 Agent Summaries (Firestore)

For the "Agentic Triage" feature, we store generated summaries:

- **What is Stored**: AI-generated summaries of email threads and triage decisions
- **Purpose**: To provide you with a history of agent actions and decisions
- **Retention**: Strict 30-day retention window. Data is hard-deleted from Firestore after 30 days.
- **Account Termination**: All user data, including summaries, is immediately deleted upon account termination.

### 4.4 Logs and Analytics

Request logs (IP address, timestamp, query metadata) are retained in Cloudflare AI Gateway for up to 30 days for analytics and security purposes. These logs do not contain full query content, only metadata such as request size, model used, and response time.

## 5. Third-Party Data Sharing and Processing

### 5.1 AI Model Providers

Your queries are processed by third-party AI providers. We explicitly disclose what data is shared:

#### Cloudflare Workers AI

- **Data Shared**: Your query text and selected model parameters
- **Purpose**: AI inference using Llama 2 and other models hosted on Cloudflare's network
- **Retention by Provider**: Cloudflare does not retain query content after processing (per their [AI Privacy Policy](https://www.cloudflare.com/trust-hub/privacy-and-data-protection/))
- **Privacy Policy**: [Cloudflare Privacy Policy](https://www.cloudflare.com/privacypolicy/)

#### Google Vertex AI (Gemini Models)

- **Data Shared**: Your query text and model configuration
- **Purpose**: AI inference using Google's Gemini models
- **Retention by Provider**: Google may retain queries for up to 30 days for abuse prevention, then deletes them (per [Vertex AI terms](https://cloud.google.com/terms/service-terms#3))
- **Training**: Google does not use your queries to train or improve their models when accessed via Vertex AI API
- **Privacy Policy**: [Google Cloud Privacy Notice](https://cloud.google.com/terms/cloud-privacy-notice)

### 5.2 Infrastructure Providers

Our Service is hosted entirely on Cloudflare's infrastructure:

- **Cloudflare Workers**: Serverless compute platform executing all Service logic
- **Cloudflare AI Gateway**: Unified routing, analytics, and caching layer for AI requests
- **Cloudflare KV & R2**: Data storage for caching and RAG functionality

Cloudflare acts as a data processor on our behalf. Their security and privacy practices are detailed in their [Trust Hub](https://www.cloudflare.com/trust-hub/).

### 5.3 Analytics Services

We use Google Analytics to help us understand how our Service is used. Google Analytics collects information sent by your browser as part of a web page request, including cookies and your IP address.

- **Purpose**: To analyze user behavior, site performance, and traffic sources
- **Consent**: Google Analytics cookies are only set if you explicitly consent via our cookie banner
- **Opt-out**: You may opt-out of Google Analytics by declining cookies or installing the [Google Analytics Opt-out Browser Add-on](https://tools.google.com/dlpage/gaoptout)
- **Privacy Policy**: [Google Privacy & Terms](https://policies.google.com/privacy)

We also use internal analytics metrics provided by Cloudflare AI Gateway, which do not rely on tracking cookies.

## 6. Data Security

We implement industry-standard security measures to protect your data:

- **Encryption in Transit**: All data transmission uses TLS 1.3 encryption
- **Encryption at Rest**: Data stored in Cloudflare KV, R2, and Firestore is encrypted at rest using provider-managed encryption keys
- **Access Controls**: Strict authentication and authorization for all Service components via IAM and RBAC
- **Secret Management**: API keys and secrets are stored securely using provider-managed secret storage
- **Network Security**: All services run behind Cloudflare's global network with strict access controls
- **DDoS Protection**: Cloudflare provides protection against distributed denial-of-service attacks

However, no method of transmission over the Internet or electronic storage is 100% secure. While we strive to use commercially acceptable means to protect your data, we cannot guarantee its absolute security.

## 7. Your Privacy Rights

Depending on your location, you may have the following rights regarding your personal data:

- **Access**: Request access to the personal data we hold about you
- **Correction**: Request correction of inaccurate or incomplete data
- **Deletion**: Request deletion of your personal data (subject to legal retention requirements)
- **Portability**: Request a copy of your data in a structured, machine-readable format
- **Objection**: Object to processing of your data for specific purposes
- **Restriction**: Request restriction of processing under certain circumstances
- **Withdrawal**: Withdraw consent where processing is based on consent

To exercise these rights, please contact us at privacy@dockworker.ai. We will respond to your request within 30 days.

## 8. Children's Privacy

Our Service is not intended for children under the age of 13. We do not knowingly collect personal information from children under 13. If you become aware that a child has provided us with personal information, please contact us. If we become aware that we have collected personal information from children without verification of parental consent, we will take steps to remove that information from our servers.

## 9. International Data Transfers

Your information may be processed in countries other than your country of residence. These countries may have data protection laws that are different from the laws of your country. By using the Service, you consent to the transfer of information to the United States and other countries where Cloudflare operates data centers. Cloudflare maintains appropriate safeguards for international data transfers as detailed in their [GDPR compliance documentation](https://www.cloudflare.com/trust-hub/gdpr/).

## 10. Changes to This Privacy Policy

We may update this Privacy Policy from time to time. We will notify you of any material changes by posting the new Privacy Policy on this page and updating the "Last Updated" date. You are advised to review this Privacy Policy periodically for any changes. Changes to this Privacy Policy are effective when they are posted on this page. Your continued use of the Service after any modifications indicates your acceptance of the updated policy.

## 11. Contact Us

If you have any questions about this Privacy Policy, please contact us:

**StevedoresAI Inc.**
- Privacy Contact: privacy@dockworker.ai
- Legal Contact: legal@dockworker.ai
- Website: dockworker.ai
`;

export const TERMS_OF_SERVICE_CONTENT = `# Terms of Service

**Last Updated**: January 7, 2026

## 1. Acceptance of Terms

By accessing or using StevedoresAI's services ("Service"), you agree to be bound by these Terms of Service ("Terms"). If you disagree with any part of the terms, you may not access the Service. These Terms apply to all visitors, users, and others who access or use the Service.

## 2. Description of Service

StevedoresAI provides an AI-powered Retrieval-Augmented Generation (RAG) platform that enables users to interact with artificial intelligence models for information retrieval, content generation, and data analysis. Our Service utilizes multiple AI providers including:

- Amazon Web Services (Bedrock / Sagemaker)
- Google Vertex AI (Gemini models)

All AI inference requests are routed through secure enterprise gateways for analytics, caching, and optimization.

## 3. Acceptable Use Policy

You agree not to use the Service to:

- Violate any applicable local, state, national, or international law
- Generate content that is unlawful, harmful, threatening, abusive, harassing, defamatory, vulgar, obscene, or otherwise objectionable
- Impersonate any person or entity, or falsely state or otherwise misrepresent your affiliation with a person or entity
- Attempt to gain unauthorized access to the Service, other accounts, computer systems, or networks
- Interfere with or disrupt the Service or servers or networks connected to the Service
- Use the Service to generate spam, phishing attempts, or malicious content
- Scrape, data mine, or use automated tools to access the Service without authorization
- Bypass any rate limiting, authentication, or security measures

## 4. Intellectual Property Rights

### 4.1 Service Content

The Service and its original content (excluding user-generated content and AI outputs), features, and functionality are and will remain the exclusive property of StevedoresAI Inc. and its licensors. The Service is protected by copyright, trademark, and other laws of both the United States and foreign countries.

### 4.2 AI-Generated Content

Content generated by AI models through the Service ("AI Outputs"), including email triage summaries:

- You retain ownership of your input prompts and queries
- AI Outputs, especially Gemini-generated triage summaries, are provided "As-Is" without warranties of accuracy
- You are responsible for reviewing and verifying the accuracy of AI Outputs before acting on them
- StevedoresAI makes no claim of ownership to AI Outputs but reserves the right to use anonymized interactions for service improvement
- You grant StevedoresAI a license to process and cache AI Outputs as necessary to provide the Service

### 4.3 User Responsibilities

You are solely responsible for ensuring that your use of AI Outputs complies with applicable laws. Furthermore, for the Mobile-First (MDX) platform, you are responsible for maintaining accurate "Agent Card" metadata and ensuring correct namespace configuration to prevent unauthorized agent interactions.

## 5. Service Availability and Modifications

We reserve the right to withdraw or amend our Service, and any service or material we provide via the Service, in our sole discretion without notice. We will not be liable if for any reason all or any part of the Service is unavailable at any time or for any period.

From time to time, we may restrict access to some parts of the Service, or the entire Service, to users, including registered users. The Service is provided through third-party infrastructure (Google Kubernetes Engine, AWS EKS, Google Vertex AI, AWS Bedrock) and may be subject to downtime or performance issues beyond our control.

## 6. Limitation of Liability

TO THE MAXIMUM EXTENT PERMITTED BY APPLICABLE LAW, IN NO EVENT SHALL STEVEDORES COMMUNITY, ITS AFFILIATES, DIRECTORS, EMPLOYEES, OR AGENTS BE LIABLE FOR ANY INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL, OR PUNITIVE DAMAGES, INCLUDING WITHOUT LIMITATION, LOSS OF PROFITS, DATA, USE, GOODWILL, OR OTHER INTANGIBLE LOSSES, RESULTING FROM:

- Your access to or use of or inability to access or use the Service
- Any conduct or content of any third party on the Service, including AI model providers
- Any AI-generated content or outputs provided through the Service
- Unauthorized access, use, or alteration of your transmissions or content
- Any bugs, viruses, or harmful code transmitted through the Service

WHETHER BASED ON WARRANTY, CONTRACT, TORT (INCLUDING NEGLIGENCE), OR ANY OTHER LEGAL THEORY, WHETHER OR NOT WE HAVE BEEN INFORMED OF THE POSSIBILITY OF SUCH DAMAGE.

## 7. Disclaimer of Warranties

THE SERVICE IS PROVIDED ON AN "AS IS" AND "AS AVAILABLE" BASIS. STEVEDORES COMMUNITY EXPRESSLY DISCLAIMS ALL WARRANTIES OF ANY KIND, WHETHER EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE IMPLIED WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE, AND NON-INFRINGEMENT.

We make no warranty that the Service will meet your requirements, be available on an uninterrupted, timely, secure, or error-free basis, or that AI-generated content will be accurate, reliable, complete, or current.

## 8. Indemnification

You agree to defend, indemnify, and hold harmless StevedoresAI Inc., its affiliates, licensors, and service providers, and its and their respective officers, directors, employees, contractors, agents, licensors, suppliers, successors, and assigns from and against any claims, liabilities, damages, judgments, awards, losses, costs, expenses, or fees (including reasonable attorneys' fees) arising out of or relating to your violation of these Terms or your use of the Service, including, but not limited to, your use of AI-generated content.

## 9. Termination

We may terminate or suspend your access to the Service immediately, without prior notice or liability, for any reason whatsoever, including without limitation if you breach the Terms. Upon termination, your right to use the Service will immediately cease.

All provisions of the Terms which by their nature should survive termination shall survive termination, including, without limitation, ownership provisions, warranty disclaimers, indemnity, and limitations of liability.

## 10. Governing Law

These Terms shall be governed and construed in accordance with the laws of the State of Delaware, United States, without regard to its conflict of law provisions. Our failure to enforce any right or provision of these Terms will not be considered a waiver of those rights.

## 11. Changes to Terms

We reserve the right, at our sole discretion, to modify or replace these Terms at any time. If a revision is material, we will try to provide at least 30 days' notice prior to any new terms taking effect. What constitutes a material change will be determined at our sole discretion. By continuing to access or use our Service after those revisions become effective, you agree to be bound by the revised terms.

## 12. A2A Protocol Governance

The Service utilizes the Agent-to-Agent (A2A) Protocol for autonomous collaboration. You acknowledge that:

- **Secure & Opaque**: Inter-agent communication is encrypted and opaque to external observers for security.
- **Autonomous Actions**: Agents may perform autonomous actions based on their programming and your high-level directives.
- **Liability**: StevedoresAI is not liable for unintended side effects resulting from complex multi-agent interactions initiated by your configuration.

## 13. Contact Information

If you have any questions about these Terms, please contact us:

**StevedoresAI Inc.**
- Email: legal@dockworker.ai
- Website: dockworker.ai
`;

export const SECURITY_LEDGER_CONTENT = `# Supply Chain Security Posture

Dockworker Release 4.0 treats container packaging as a cryptographic supply chain problem—not a Dockerfile convenience layer.

## Hermetic Build Isolation

- Nix sandbox builds block ambient network and host filesystem leakage during compilation
- Dev shells are bootstrapped from lockfile-pinned flake inputs (\`nix develop\`)
- Binary hashes produced locally are designed to match CI and production targets 1:1

## Distroless Packaging (apko)

- Images are assembled declaratively via apko manifests—no shell, no package manager inside runtime
- Multi-arch targets (linux/amd64, linux/arm64) are built concurrently
- Stripped distroless footprints reduce attack surface versus glibc-heavy base images

## Signing & Verification

- Release images are intended for cosign / Sigstore keyless or key-based attestation
- Registry promotion gates compare manifest digests before Flux GitOps sync to GKE
- Kubernetes Registry Broker parity checks block drifted artifacts from reaching live pods

## Vulnerability Management

- Trivy and policy scanners are run in CI OCI build pipelines
- Zero-CVE distroless targets are the default packaging goal for Release 4.0 stacks
- Security findings are tracked in this ledger and release manifests

## Reporting

Report security issues responsibly to community@stevedores.org. Do not file public GitHub issues for undisclosed vulnerabilities.
`;

export const APACHE_LICENSE_NOTICE = `Apache License
Version 2.0, January 2004
http://www.apache.org/licenses/

Copyright 2026 StevedoresAI Inc. / dockworker.ai contributors

Licensed under the Apache License, Version 2.0 (the "License");
you may not use this file except in compliance with the License.
You may obtain a copy of the License at

    http://www.apache.org/licenses/LICENSE-2.0

Unless required by applicable law or agreed to in writing, software
distributed under the License is distributed on an "AS IS" BASIS,
WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
See the License for the specific language governing permissions and
limitations under the License.`;
