// Seeds Agent_Skill_Binding__c wiring for the demo agents. Safe to re-run:
// bindings upsert by Binding_Key__c (agent and subagent) and their items are replaced.
// sf apex run --file scripts/apex/seed_agent_skill_bindings.apex --target-org <org>

Map<String, String> labels = new Map<String, String>{
    'customer_support_progressive_pd2' => 'Customer Support (Progressive Disclosure)'
};

// Subagent block in each agent's script that loads skills.
Map<String, String> subagents = new Map<String, String>{
    'customer_support_progressive_pd2' => 'generic_handler'
};

List<List<String>> supportItems = new List<List<String>>{
    new List<String>{ 'role-customer-support-agent', 'Always' },
    new List<String>{ 'core-skill-ltmManagement-service-agent', 'Always' },
    new List<String>{ 'core-skill-txt-response-guidelines', 'Always' },
    new List<String>{ 'skill-product-information-qa', 'Default' },
    new List<String>{ 'skill-troubleshooting-support', 'Selectable' },
    new List<String>{ 'skill-support-case-management', 'Selectable' },
    new List<String>{ 'skill-order-status-support', 'Selectable' }
};

// Action names declared in each agent's script; skills can only reference these tools.
Map<String, String> agentTools = new Map<String, String>{
    'customer_support_progressive_pd2' => 'create_case,create_escalation_ticket,get_order_status,fetch_support_history,track_shipment,fetch_account_data,get_product_info,send_verification_email'
};

List<Agent_Skill_Binding__c> bindings = new List<Agent_Skill_Binding__c>();
for (String agentName : labels.keySet()) {
    bindings.add(new Agent_Skill_Binding__c(
        Name = labels.get(agentName),
        Agent_Developer_Name__c = agentName,
        Subagent__c = subagents.get(agentName),
        Binding_Key__c = Agent_Skill_State.bindingKey(agentName, subagents.get(agentName)),
        Status__c = 'Active',
        Locale__c = 'en-US',
        Agent_Tools__c = agentTools.get(agentName)
    ));
}
upsert bindings Binding_Key__c;

delete [SELECT Id FROM Agent_Skill_Binding_Item__c WHERE Binding__c IN :bindings];

List<Agent_Skill_Binding_Item__c> items = new List<Agent_Skill_Binding_Item__c>();
for (Agent_Skill_Binding__c b : bindings) {
    Integer order = 1;
    for (List<String> entry : supportItems) {
        items.add(new Agent_Skill_Binding_Item__c(Binding__c = b.Id, Skill_Name__c = entry[0], Mode__c = entry[1], Order__c = order++));
    }
}
insert items;
System.debug('Seeded ' + bindings.size() + ' bindings with ' + items.size() + ' items.');
