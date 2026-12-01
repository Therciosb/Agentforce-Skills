/**
 * Invocable Apex action for loading Agent_Context__c and formatting it into a string
 * for use as agent_memory in Agentforce. Replaces the Get Records flow logic.
 */
public with sharing class LoadAgentMemory {
    public class MemoryState {
        @AuraEnabled public Boolean loaded;
        @AuraEnabled public String agent_memory;
        @AuraEnabled public String summary;
        @AuraEnabled public String goal;
        @AuraEnabled public Boolean has_issue;
        @AuraEnabled public String style;
    }

    @InvocableMethod(
        label='Load Agent Memory'
        description='Loads Agent_Context__c by contact ID and returns a formatted string and MemoryState object for agent personalization.'
    )
    public static List<OutputParameters> loadMemory(List<InputParameters> inputs) {
        List<OutputParameters> outputs = new List<OutputParameters>();
        for (InputParameters input : inputs) {
            outputs.add(loadMemoryForContact(input));
        }
        return outputs;
    }

    private static OutputParameters loadMemoryForContact(InputParameters input) {
        OutputParameters output = new OutputParameters();
        output.agentMemory = '';

        if (String.isBlank(input.contactId)) {
            output.memoryState = buildState(false, '', '', '', false, '');
            return output;
        }

        List<Agent_Context__c> records = [
            SELECT Id, Name, Last_Topic_Summary__c, Pending_Goal__c,
                   Unresolved_Issue__c, Communication_Style__c, User_Tier__c
            FROM Agent_Context__c
            WHERE Contact__c = :input.contactId
            LIMIT 1
        ];

        if (records.isEmpty()) {
            output.memorySummary = '';
            output.memoryGoal = '';
            output.hasIssue = false;
            output.memoryStyle = '';
            output.memoryState = buildState(true, '', '', '', false, '');
            return output;
        }

        Agent_Context__c ctx = records[0];
        output.agentMemory = formatContext(ctx);
        output.memorySummary = ctx.Last_Topic_Summary__c;
        output.memoryGoal = ctx.Pending_Goal__c;
        output.hasIssue = ctx.Unresolved_Issue__c == true;
        output.memoryStyle = ctx.Communication_Style__c;
        output.memoryState = buildState(
            true,
            output.agentMemory,
            output.memorySummary,
            output.memoryGoal,
            output.hasIssue,
            output.memoryStyle
        );
        return output;
    }

    public static MemoryState buildState(
        Boolean loaded,
        String agentMemory,
        String summary,
        String goal,
        Boolean hasIssue,
        String style
    ) {
        MemoryState state = new MemoryState();
        state.loaded = loaded == true;
        state.agent_memory = agentMemory != null ? agentMemory : '';
        state.summary = summary != null ? summary : '';
        state.goal = goal != null ? goal : '';
        state.has_issue = hasIssue == true;
        state.style = style != null ? style : '';
        return state;
    }

    public static String formatContext(Agent_Context__c ctx) {
        List<String> parts = new List<String>();

        if (String.isNotBlank(ctx.Name)) {
            parts.add('Name: ' + ctx.Name);
        }
        if (String.isNotBlank(ctx.Last_Topic_Summary__c)) {
            parts.add('Last Topic Summary: ' + ctx.Last_Topic_Summary__c);
        }
        if (String.isNotBlank(ctx.Pending_Goal__c)) {
            parts.add('Pending Goal: ' + ctx.Pending_Goal__c);
        }
        parts.add('Unresolved Issue: ' + (ctx.Unresolved_Issue__c == true ? 'Yes' : 'No'));
        if (String.isNotBlank(ctx.Communication_Style__c)) {
            parts.add('Communication Style: ' + ctx.Communication_Style__c);
        }
        if (String.isNotBlank(ctx.User_Tier__c)) {
            parts.add('User Tier: ' + ctx.User_Tier__c);
        }

        return String.join(parts, '\n');
    }

    public class InputParameters {
        @InvocableVariable(label='Contact ID' description='Contact ID to look up Agent_Context__c' required=true)
        public String contactId;

        @InvocableVariable(label='Variable Name' description='Target variable name for output mapping (default: agent_memory)')
        public String variableName;
    }

    public class OutputParameters {
        @InvocableVariable(label='Memory State' description='Combined long-term memory state object (loaded, agent_memory, summary, goal, has_issue, style).')
        public MemoryState memoryState;
        @InvocableVariable(label='Agent Memory' description='Formatted merge of all memory fields for agent personalization')
        public String agentMemory;
        @InvocableVariable(label='Memory Summary' description='Last topic summary for checkpoint agents')
        public String memorySummary;
        @InvocableVariable(label='Memory Goal' description='Pending goal for checkpoint agents')
        public String memoryGoal;
        @InvocableVariable(label='Has Issue' description='Unresolved issue flag for checkpoint agents')
        public Boolean hasIssue;
        @InvocableVariable(label='Memory Style' description='Communication style for checkpoint agents')
        public String memoryStyle;
    }
}