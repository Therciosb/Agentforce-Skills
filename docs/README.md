# Agent Skills Framework — Documentation

Documentation for the reusable **Agent Skills framework** for Agentforce, its Agent Script patterns, optional integrations, and executive/architect overview presentation.

## Presentation

| Document | Audience | Description |
|---|---|---|
| [Agent Skills Framework Presentation](agent-skills-framework-presentation.html) | Architects, engineering leads, stakeholders | Self-contained interactive 12-slide HTML deck covering progressive disclosure with the Customer Support agent (`customer_support_progressive_pd2` / `generic_handler`), runtime mechanics, and multi-agent enterprise value |

## Framework Documentation

| Document | Audience | Description |
|---|---|---|
| [Agent-Skills-Framework-for-FDE](Agent-Skills-Framework-for-FDE.md) | FDE engineers | Problem statement, enterprise value, full architecture (`Agent_Skill_Catalog`, `Agent_Skill_State`, per-subagent wiring, Admin app), progressive disclosure (`generic_handler`), and legacy topic-based Agent Script patterns |
| [Apex Action Contracts](Apex%20Action%20Contracts.md) | Engineers | Invocable API contracts for `Agent_Skill_State`, `Agent_Skill_LoadAndCompose`, `Agent_Skill_Loader`, `Agent_Skill_PromptComposer`, and `Agent_Skill_Catalog` lookup rules |
| [DMO Seeding Guide](DMO%20Seeding%20Guide.md) | Admins, engineers | Seeding skills (`Agent_Skills_Repo__c`), agent wirings (`Agent_Skill_Binding__c`), and routing test cases (`Agent_Skill_Test_Case__c`) |
| [Admin-App-Setup](Admin-App-Setup.md) | Admins | Permission sets, `Agent_Skills_Admin` tabs and utility bar, Platform Cache partition, and troubleshooting |

## Agent Script Reference

| Document | Description |
|---|---|
| [Agent Script Manual v5](Agent%20Script%20Manual%20v5.md) | Language model, execution model, blocks, variables, actions vs tools, conditionals, transitions, patterns, LTM reference, troubleshooting |

## Optional Integrations

| Document | Description |
|---|---|
| [LTM Integration Mapping](LTM%20Integration%20Mapping.md) | Optional persistent memory: `Agent_Context__c` schema, `LoadAgentMemory` / `Save_Agent_ContextObject` contracts, and deterministic `after_reasoning` checkpoint pattern. **No dependency on LTM-Agentforce.** |
| [LWC in Agent Responses Guide](LWC-in-Agent-Responses-Guide.md) | Step-by-step guide to render agent action output with custom LWC and Custom Lightning Types |
| [Generic Render Action Implementation Plan](Generic-Render-Action-Implementation-Plan.md) | Generic Apex action (`GenericRenderAction`) + `genericDataRenderer` LWC + `core-skill-render-data-format` |
| [Render Data LWC Troubleshooting](Render-Data-LWC-Troubleshooting.md) | Troubleshooting checklist for `Render_Data` / `genericDataRenderer` LWC output |
