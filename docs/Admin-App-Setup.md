# Agent Skills 2.0 Admin App Setup

Setup and troubleshooting checklist for the **Agent Skills 2.0 Admin** Lightning app (`Agent_Skills_Admin`) and agent runtime permissions.

## 1. Permission Sets

| Permission Set | Assign To | Grants |
|---|---|---|
| **Agent Skills Agent Runtime** (`Agent_Skills_Agent_Runtime`) | **Agent bot user** (`default_agent_user` in `.agent` config) | Apex access to `Agent_Skill_State`, `Agent_Skill_Catalog`, `Agent_Skill_LoadAndCompose`, `Agent_Skill_Loader`, `Agent_Skill_PromptComposer`, `GenericRenderAction`; Read access to `Agent_Skills_Repo__c`, `Agent_Skill_Binding__c`, `Agent_Skill_Binding_Item__c`; Create access to `Agent_Skill_Usage__e` / `Agent_Skill_Usage_Log__c`; plus CRUD/FLS on objects touched by agent tools |
| **Agent Skills Author** (`Agent_Skills_Author`) | Skill authors / admins | Full authoring access to `Agent_Skills_Repo__c`, `Agent_Skill_Binding__c`, `Agent_Skill_Binding_Item__c`, `Agent_Skill_Test_Case__c`, `Agent_Skill_Test_Result__c`, and `Agent_Skills_Admin` app tabs |
| **Agent Skills Reviewer** (`Agent_Skills_Reviewer`) | Governance reviewers | Review/approval access to `Agent_Skills_Repo__c` and read access to bindings, tests, and usage logs |
| **Agent Skills Consumer** (`Agent_Skills_Consumer`) | Read-only users / analysts | Read access to skills, bindings, test results, and usage logs |

**Assign to the agent bot user:** Setup → Users → select the Einstein Agent User → Permission Set Assignments → Add Assignments → **Agent Skills Agent Runtime**.

## 2. App Navigation & Utility Bar

The `Agent_Skills_Admin` Lightning app includes 5 tabs plus a utility bar:

- **Home** — `skillBuilder` LWC (AI-assisted Draft skill generator via `Generate_Agent_Skill` prompt template)
- **Skills** (`Agent_Skills_Repo__c`) — Skill catalog with tabbed record page and `skillDependencyTree` LWC
- **Agents** (`skillAgentWiring`) — Per-agent, per-subagent skill wiring (`Always`, `Default`, `Selectable`), `Agent_Tools__c`, `Require_Approval__c`, Agent Script snippet generator, and live `skillStatePreview`
- **Tests** (`skillTestStudio`) — Per-subagent routing test cases (`Agent_Skill_Test_Case__c`), live routing execution via `Route_Agent_Skill`, result history (`Agent_Skill_Test_Result__c`), live `skillStatePreview`, and Testing Center YAML export
- **Usage** (`Agent_Skill_Usage_Log__c`) — Runtime invocation logs captured from `Agent_Skill_Usage__e`
- **Utility Bar** (`Agent_Skills_Admin_UtilityBar`) — Quick actions: New Skill, Import, Export, Bulk Edit

## 3. Platform Cache Partition

`Agent_Skill_Catalog` uses the `local.AgentSkills` org Platform Cache partition (`force-app/main/default/cachePartitions/AgentSkills.cachePartition-meta.xml`). In orgs without allocated org cache capacity, `Agent_Skill_Catalog` gracefully falls back to transaction-scoped caching + SOQL without failing.

## 4. Troubleshooting

### Data not showing in list views
1. Switch the list view dropdown from **Recently Viewed** to **All**.
2. Hard refresh the page (`Cmd+Shift+R` / `Ctrl+Shift+R`).
3. Verify the seed scripts were run (see [DMO Seeding Guide](DMO%20Seeding%20Guide.md)).

### Instruction Body not showing on `Agent_Skills_Repo__c` record page
1. Log out and log back in after deploying layouts/FLS.
2. Assign one of the `Agent_Skills_*` permission sets (preferred) or verify FLS on `InstructionBody__c`, `Description__c`, `WhenToUse__c`, and `References__c` for your profile.

### Missing tabs in `Agent_Skills_Admin`
Assign `Agent_Skills_Author` (or `Reviewer`/`Consumer`) to your user, or set tab visibility to **Default On** on your profile under Setup → Profiles → Object Settings / Tab Settings.
