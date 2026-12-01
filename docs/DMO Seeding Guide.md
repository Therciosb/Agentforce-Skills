# DMO Seeding Guide

Seed scripts populate the Customer Support demo dataset: skill instructions (`Agent_Skills_Repo__c`), per-subagent agent wiring (`Agent_Skill_Binding__c`), and skill routing test cases (`Agent_Skill_Test_Case__c`).

## Seed Assets

- **CSV sources:** `data/agent-skills/{roles,skills,workflows,drafts}.csv` (see `data/agent-skills/README.md`)
- **Apex service:** `Agent_Skill_SeedService.seedCustomerSupportDemo()`
- **Runner scripts:**
  1. `scripts/apex/seed_agent_skills.apex` — upserts the 18 active demo instruction records (and 3 `Agent_Context__c` demo records if `Agent_Context__c` exists in the org)
  2. `scripts/apex/seed_agent_skill_bindings.apex` — upserts the `customer_support_progressive_pd2:generic_handler` binding and its 7 wired items (`Always` / `Default` / `Selectable`) + `Agent_Tools__c`
  3. `scripts/apex/seed_agent_skill_tests.apex` — seeds 5 routing test cases for `customer_support_progressive_pd2` / `generic_handler`

## Commands

```bash
# 1. Seed skill instructions (and optional LTM demo contexts)
sf apex run --file scripts/apex/seed_agent_skills.apex --target-org <orgAlias>

# 2. Seed agent wiring for customer_support_progressive_pd2 / generic_handler
sf apex run --file scripts/apex/seed_agent_skill_bindings.apex --target-org <orgAlias>

# 3. Seed routing test cases for the Tests tab
sf apex run --file scripts/apex/seed_agent_skill_tests.apex --target-org <orgAlias>
```

## Expected Demo Dataset

- **`Agent_Skills_Repo__c` (18 active seeded records):**
  - **1 Role:** `role-customer-support-agent`
  - **5 Core Skills:** `core-skill-ltmManagement-service-agent`, `core-skill-user-otp-authentication`, `core-skill-txt-response-guidelines`, `core-skill-HTML-formatting-guidelines`, `core-skill-render-data-format`
  - **4 Skills:** `skill-product-information-qa`, `skill-troubleshooting-support`, `skill-support-case-management`, `skill-order-status-support`
  - **8 Workflows:** `workflow-support-case-lifecycle`, `workflow-escalate-to-human`, `workflow-troubleshooting-wifi-modem`, `workflow-troubleshooting-5g-modem`, `workflow-troubleshooting-iphone-16`, `workflow-troubleshooting-iphone-16-pro`, `workflow-troubleshooting-galaxy-s25`, `workflow-troubleshooting-galaxy-s25-ultra`
- **`Agent_Skill_Binding__c` (1 active binding, 7 items):**
  - `customer_support_progressive_pd2` / `generic_handler`:
    - `Always`: `role-customer-support-agent`, `core-skill-ltmManagement-service-agent`, `core-skill-txt-response-guidelines`
    - `Default`: `skill-product-information-qa`
    - `Selectable`: `skill-troubleshooting-support`, `skill-support-case-management`, `skill-order-status-support`
- **`Agent_Skill_Test_Case__c` (5 routing cases):** Product price, Device troubleshooting, Order status, Shipment tracking, Case history.
- **`Agent_Context__c` (optional, 3 demo contexts):** Alexander Reed, Charles Davies, Sofia Rodriguez.

## Verification Queries

```bash
sf data query -q "SELECT Name, Type__c, Status__c, Version__c FROM Agent_Skills_Repo__c ORDER BY Type__c, Name" --target-org <orgAlias>
sf data query -q "SELECT Agent_Developer_Name__c, Subagent__c, Binding_Key__c, Status__c FROM Agent_Skill_Binding__c" --target-org <orgAlias>
sf data query -q "SELECT Name, Agent_Developer_Name__c, Subagent__c, Expected_Skills__c FROM Agent_Skill_Test_Case__c" --target-org <orgAlias>
```

## Notes

- All scripts are idempotent and safe to re-run (skills upsert by `ExternalId__c`, bindings upsert by `Binding_Key__c`).
- Note that `seed_agent_skill_tests.apex` replaces all `Agent_Skill_Test_Case__c` records for `customer_support_progressive_pd2`; avoid re-running it if you have added custom test cases you want to keep.
