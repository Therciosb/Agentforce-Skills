# Agent Skills 2.0 Framework for Agentforce

A reusable **Agent Skills 2.0 Framework** for Salesforce **Agentforce**. Store agent personas, cross-cutting behaviors, topic skills, and reusable workflows as CRM records (`Agent_Skills_Repo__c`), wire them to agent subagents via data (`Agent_Skill_Binding__c`), and compose prompt-ready instructions with automatic tool gating at runtime—without redeploying agent bundles for instruction changes.

---

## Why Agent Skills?

Building enterprise AI agents often runs into recurring bottlenecks:
- **Hardcoded prompts** require redeploying agent bundles for every policy or procedure tweak.
- **Duplicated instructions** diverge across topics and agents when shared behaviors (verification, escalation, tone, formatting) are copy-pasted.
- **Bloated context windows** waste tokens and degrade tool selection when every instruction and tool is loaded on every turn.
- **Weak governance** makes it difficult to version, approve, localize, and audit prompt changes.

The Agent Skills 2.0 Framework solves this by **separating instructions and wiring from Agent Script**:
- **CRM-backed instruction repository** (`Agent_Skills_Repo__c`) organized into `role-*`, `core-skill-*`, `skill-*`, and `workflow-*` records with recursive `References__c` expansion, semantic versioning, effective dates, approval gating, locale filtering, and Org Cache (`AgentSkills` partition).
- **Progressive disclosure via a single host subagent** (`generic_handler`): `Agent_Skill_State` returns a single `skill_state` object containing the `skill_menu`, `active_skills`, composed `skill_instructions`, `skill_warnings`, and a `tools` allowlist map for deterministic `available when` tool gating.
- **Zero-redeploy wiring** (`Agent_Skill_Binding__c` / `Agent_Skill_Binding_Item__c`): bind `Always`, `Selectable`, and `Default` skills per agent and subagent in the **Agent Skills 2.0 Admin** app.
- **Built-in authoring, routing tests, and telemetry**: 5-tab Lightning Admin app (Home, Skills, Agents, Tests, Usage) plus a utility-bar Prompt Previewer, automated skill-routing test runner (`Route_Agent_Skill`), Testing Center YAML export, and `Agent_Skill_Usage__e` telemetry.

For deep-dive architecture and Agent Script contracts, see [Agent-Skills-Framework-for-FDE](docs/Agent-Skills-Framework-for-FDE.md) and the interactive [Executive & Architecture Presentation](docs/agent-skills-framework-presentation.html).

---

## Standalone Design (Optional LTM)

**This project is fully standalone.** It does not depend on any external Long-Term Memory project.

- **Core framework** — `Agent_Skill_Catalog`, `Agent_Skill_Loader`, `Agent_Skill_PromptComposer`, `Agent_Skill_LoadAndCompose`, `Agent_Skill_State`, custom objects, Admin LWC app, and permission sets work in any Salesforce org with Agentforce enabled.
- **`customer_support_progressive_pd2`** *(recommended reference agent)* — Wired single-host (`generic_handler`) progressive-disclosure agent with `Agent_Skill_State`, mid-turn `switch_skills`, tool gating, and optional LTM via a single `memory_state` object (`LoadAgentMemory` / `SaveAgentContext`).
- **`skill_load_test`** — Minimal agent (no LTM) to validate the load/compose pipeline.
- **`customer_support_skill_demo`** — Legacy multi-topic demo with optional LTM (`Agent_Context__c`).
- **`render_data_test`** — Demonstrates structured UI rendering in agent responses via `GenericRenderAction` and `genericDataRenderer` LWC.

---

## Prerequisites

- Salesforce org (API 66.0+) with **Agentforce** and **Agent Script** enabled
- **Salesforce CLI (`sf`)** for deployment, testing, and agent publishing
- An **Agentforce Bot User** in your target org (used in `default_agent_user` / `<botUser>`)

---

## Quick Start

### 1. Clone and Configure Your Agent Bot User

```bash
git clone https://github.com/<your-org>/Agentforce-Skills.git
cd Agentforce-Skills
```

Before publishing any demo agent bundle, replace the placeholder `agent_user@your-org.ext` in `force-app/main/default/aiAuthoringBundles/*/*.agent` (and `force-app/main/default/bots/*/*.bot-meta.xml`) with your org's Agentforce bot user username.

### 2. Deploy Core Metadata (2-Step Deploy)

Deploy the framework objects, Apex, Flows, Admin LWC UI, and Permission Sets first (before publishing agent bundles):

```bash
sf project deploy start --manifest manifest/package-no-agent.xml --target-org <your-org-alias>
```

> **Note:** Do not deploy `aiAuthoringBundles` directly with `sf project deploy start --source-dir force-app/main/default` on a fresh org. Deploy core metadata first using `manifest/package-no-agent.xml`, seed the skills, and then publish agent bundles in Step 6 using `sf agent publish authoring-bundle`.

Targeted manifests are also available in `manifest/` (`package-apex.xml`, `package-deploy-objects.xml`, `package-ui.xml`, `package-no-agent.xml`).

### 3. Run the Core Apex Test Suite

```bash
sf apex run test \
  --tests Agent_Skill_Catalog_Test,Agent_Skill_Loader_Test,Agent_Skill_PromptComposer_Test,Agent_Skill_LoadAndCompose_Test,Agent_Skill_State_Test,Agent_Skill_Binding_Controller_Test,Agent_Skill_Test_Runner_Test \
  --target-org <your-org-alias> \
  --result-format human
```

### 4. Assign Permission Sets

- Assign **`Agent_Skills_Agent_Runtime`** to your **agent bot user** (Setup → Users → bot user → Permission Set Assignments).
- Assign **`Agent_Skills_Author`** (or `Agent_Skills_Reviewer` / `Agent_Skills_Consumer`) to admins/authors who will use the **Agent Skills 2.0 Admin** app.

> **Tool permissions:** Agent actions run **as the bot user**. `Agent_Skills_Agent_Runtime` grants access to the framework Apex classes, `Agent_Context__c`, `Case`, and `ASR_Customer_Onboarding__c` (used by `SendVerificationEmail`). If you add custom actions that read/write other objects, grant those object/field permissions to the bot user as well.

### 5. Seed Demo Skills, Bindings, and Routing Tests

```bash
# Seed roles, core skills, skills, workflows (and optional Agent_Context__c demo contacts)
sf apex run --file scripts/apex/seed_agent_skills.apex --target-org <your-org-alias>

# Seed subagent bindings and skill routing test cases for customer_support_progressive_pd2
sf apex run --file scripts/apex/seed_agent_skill_bindings.apex --target-org <your-org-alias>
sf apex run --file scripts/apex/seed_agent_skill_tests.apex --target-org <your-org-alias>
```

### 6. Validate and Publish the Reference Agent

```bash
sf agent validate authoring-bundle --api-name customer_support_progressive_pd2 --target-org <your-org-alias>
sf agent publish authoring-bundle --api-name customer_support_progressive_pd2 --target-org <your-org-alias>
```

---

## Project Structure

```
Agentforce-Skills/
├── force-app/main/default/
│   ├── aiAuthoringBundles/          # Agent Script source of truth (.agent files)
│   │   ├── customer_support_progressive_pd2/  # Wired progressive-disclosure reference agent
│   │   ├── skill_load_test/                   # Minimal load/compose validation agent
│   │   ├── customer_support_skill_demo/       # Legacy multi-topic demo (optional LTM)
│   │   └── render_data_test/                  # Generic Render Action demo
│   ├── classes/                     # Catalog, Loader, Composer, State, Seed, Builder, TestRunner, LTM, Demo tools
│   ├── lwc/                         # Agent Skills 2.0 Admin UI & genericDataRenderer LWC
│   ├── objects/                     # Agent_Skills_Repo__c, Agent_Skill_Binding__c, Test & Usage objects
│   ├── genAiPromptTemplates/        # Generate_Agent_Skill, Route_Agent_Skill
│   ├── flows/                       # Optional Flow wrappers (Load_And_Compose, Render_Data, LTM)
│   ├── customApplications/          # Agent_Skills_Admin Lightning app
│   └── permissionsets/              # Author, Reviewer, Consumer, Agent_Runtime
├── data/agent-skills/               # CSV seed data (roles, skills, workflows, references)
├── scripts/apex/                    # Anonymous Apex seed & smoke-test scripts
├── manifest/                        # Pre-built targeted deployment manifests
├── specs/                           # Agentforce Testing Center specs
└── docs/                            # Engineering docs & self-contained HTML presentation
```

---

## Documentation

| Document | Description |
|----------|-------------|
| [Documentation Index](docs/README.md) | Overview of all guides and references |
| [Agent-Skills-Framework-for-FDE](docs/Agent-Skills-Framework-for-FDE.md) | Primary engineering guide: architecture, progressive disclosure, Agent Script rules |
| [Apex Action Contracts](docs/Apex%20Action%20Contracts.md) | `Agent_Skill_State`, `LoadAndCompose`, `Loader`, `PromptComposer`, and `Catalog` contracts |
| [Agent Script Manual v5](docs/Agent%20Script%20Manual%20v5.md) | Agent Script language, execution model, blocks, and patterns |
| [Admin-App-Setup](docs/Admin-App-Setup.md) | 5-tab Admin app, permission sets, and governance setup |
| [DMO Seeding Guide](docs/DMO%20Seeding%20Guide.md) | Seeding instruction records, bindings, and routing tests |
| [LTM Integration Mapping](docs/LTM%20Integration%20Mapping.md) | Optional persistent memory (`Agent_Context__c`, `LoadAgentMemory`, `SaveAgentContext`, `memory_state`) |
| [Generic Render Action Plan](docs/Generic-Render-Action-Implementation-Plan.md) | Structured UI rendering (`table`, `card`, `list`, `key-value`) in agent responses |
| [LWC in Agent Responses Guide](docs/LWC-in-Agent-Responses-Guide.md) | Configuring custom Lightning types and LWCs for agent output |
| [HTML Presentation](docs/agent-skills-framework-presentation.html) | Self-contained 12-slide interactive architecture & value deck (open locally in any browser) |

---

## Contributing & Security

- See [CONTRIBUTING.md](CONTRIBUTING.md) for development conventions and pull request guidelines.
- See [SECURITY.md](SECURITY.md) for responsible vulnerability reporting.
- Licensed under the [MIT License](LICENSE).
