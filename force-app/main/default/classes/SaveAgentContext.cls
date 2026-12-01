/**
 * Invocable Apex action for saving Agent_Context__c. Accepts scalar inputs only;
 * queries by contact_id internally and creates or updates the record, returning
 * both success and the refreshed MemoryState object.
 */
public with sharing class SaveAgentContext {
    @InvocableMethod(
        label='Save Agent Context'
        description='Creates or updates Agent_Context__c by contact ID with extracted memory values and returns the refreshed MemoryState.'
    )
    public static List<OutputParameters> saveContext(List<InputParameters> inputs) {
        List<OutputParameters> outputs = new List<OutputParameters>();
        for (InputParameters input : inputs) {
            outputs.add(saveContextForContact(input));
        }
        return outputs;
    }

    private static OutputParameters saveContextForContact(InputParameters input) {
        OutputParameters output = new OutputParameters();
        output.success = false;

        if (String.isBlank(input.contactId)) {
            output.memoryState = LoadAgentMemory.buildState(false, '', '', '', false, '');
            return output;
        }

        List<Agent_Context__c> existing = [
            SELECT Id, Name, Last_Topic_Summary__c, Pending_Goal__c,
                   Unresolved_Issue__c, Communication_Style__c, User_Tier__c
            FROM Agent_Context__c
            WHERE Contact__c = :input.contactId
            LIMIT 1
        ];

        try {
            Agent_Context__c ctx;
            if (!existing.isEmpty()) {
                ctx = existing[0];
                ctx.Last_Topic_Summary__c = input.newSummary != null ? input.newSummary : '';
                ctx.Pending_Goal__c = input.newGoal != null ? input.newGoal : '';
                ctx.Unresolved_Issue__c = input.hasIssue != null && input.hasIssue;
                ctx.Communication_Style__c = input.newStyle != null ? input.newStyle : '';
                update ctx;
            } else {
                ctx = new Agent_Context__c();
                ctx.Contact__c = input.contactId;
                ctx.Last_Topic_Summary__c = input.newSummary != null ? input.newSummary : '';
                ctx.Pending_Goal__c = input.newGoal != null ? input.newGoal : '';
                ctx.Unresolved_Issue__c = input.hasIssue != null && input.hasIssue;
                ctx.Communication_Style__c = input.newStyle != null ? input.newStyle : '';
                insert ctx;
            }
            output.success = true;
            output.memoryState = LoadAgentMemory.buildState(
                true,
                LoadAgentMemory.formatContext(ctx),
                ctx.Last_Topic_Summary__c,
                ctx.Pending_Goal__c,
                ctx.Unresolved_Issue__c == true,
                ctx.Communication_Style__c
            );
        } catch (Exception e) {
            output.success = false;
            output.memoryState = LoadAgentMemory.buildState(
                true,
                '',
                input.newSummary,
                input.newGoal,
                input.hasIssue == true,
                input.newStyle
            );
        }
        return output;
    }

    public class InputParameters {
        @InvocableVariable(label='Contact ID' description='Contact used to find or create Agent_Context__c' required=true)
        public String contactId;

        @InvocableVariable(label='New Summary' description='Concise summary of the current conversation')
        public String newSummary;

        @InvocableVariable(label='New Goal' description='Pending goal to continue in next session')
        public String newGoal;

        @InvocableVariable(label='Has Issue' description='True when unresolved issue should remain open')
        public Boolean hasIssue;

        @InvocableVariable(label='New Style' description='Updated communication style preference')
        public String newStyle;
    }

    public class OutputParameters {
        @InvocableVariable(label='Success' description='Whether the save succeeded')
        public Boolean success;

        @InvocableVariable(label='Memory State' description='Refreshed long-term memory state object after saving')
        public LoadAgentMemory.MemoryState memoryState;
    }
}