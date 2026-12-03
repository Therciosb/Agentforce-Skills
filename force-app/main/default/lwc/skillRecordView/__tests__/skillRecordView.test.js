import { createElement } from 'lwc';
import SkillRecordView from 'c/skillRecordView';
import { getRecord, updateRecord, deleteRecord } from 'lightning/uiRecordApi';

const MOCK_DRAFT_RECORD = {
    id: 'a00000000000001AAA',
    fields: {
        Name: { value: 'skill-returns' },
        Type__c: { value: 'Skill' },
        Status__c: { value: 'Draft' },
        Version__c: { value: '1.0' },
        Locale__c: { value: 'en-US' },
        Priority__c: { value: 10 },
        Description__c: { value: 'Handles return requests' },
        WhenToUse__c: { value: 'Customer asks for a return or refund.' },
        InstructionBody__c: { value: 'Ask for order number and verify eligibility.' },
        References__c: { value: 'workflow-refund' }
    }
};

const MOCK_ACTIVE_RECORD = {
    ...MOCK_DRAFT_RECORD,
    fields: {
        ...MOCK_DRAFT_RECORD.fields,
        Status__c: { value: 'active' }
    }
};

async function flushPromises() {
    // eslint-disable-next-line @lwc/lwc/no-async-operation
    await new Promise((resolve) => setTimeout(resolve, 0));
}

describe('c-skill-record-view', () => {
    afterEach(() => {
        while (document.body.firstChild) {
            document.body.removeChild(document.body.firstChild);
        }
        jest.clearAllMocks();
    });

    function build(record) {
        const el = createElement('c-skill-record-view', { is: SkillRecordView });
        el.recordId = record.id;
        document.body.appendChild(el);
        getRecord.emit(record);
        return el;
    }

    function buttonByLabel(el, label) {
        return [...el.shadowRoot.querySelectorAll('lightning-button')].find(
            (b) => b.label === label
        );
    }

    it('shows Activate, Edit, and Delete buttons for a Draft skill and activates on click', async () => {
        updateRecord.mockResolvedValue({});
        const el = build(MOCK_DRAFT_RECORD);
        await flushPromises();

        const activateBtn = buttonByLabel(el, 'Activate');
        expect(activateBtn).not.toBeUndefined();
        expect(buttonByLabel(el, 'Edit')).not.toBeUndefined();
        expect(buttonByLabel(el, 'Delete')).not.toBeUndefined();

        activateBtn.click();
        await flushPromises();

        expect(updateRecord).toHaveBeenCalledWith({
            fields: {
                Id: MOCK_DRAFT_RECORD.id,
                Status__c: 'active'
            }
        });
    });

    it('hides Activate button for an already Active skill', async () => {
        const el = build(MOCK_ACTIVE_RECORD);
        await flushPromises();

        expect(buttonByLabel(el, 'Activate')).toBeUndefined();
        expect(buttonByLabel(el, 'Edit')).not.toBeUndefined();
        expect(buttonByLabel(el, 'Delete')).not.toBeUndefined();
    });

    it('enters Edit mode and saves updated fields via updateRecord', async () => {
        updateRecord.mockResolvedValue({});
        const el = build(MOCK_DRAFT_RECORD);
        await flushPromises();

        buttonByLabel(el, 'Edit').click();
        await flushPromises();

        const inputs = [...el.shadowRoot.querySelectorAll('lightning-input, lightning-combobox, lightning-textarea')];
        inputs.forEach((input) => {
            input.reportValidity = jest.fn(() => true);
        });

        const descInput = el.shadowRoot.querySelector('[data-field="description"]');
        descInput.dispatchEvent(new CustomEvent('change', { detail: { value: 'Updated description' } }));
        await flushPromises();

        buttonByLabel(el, 'Save').click();
        await flushPromises();

        expect(updateRecord).toHaveBeenCalledWith({
            fields: expect.objectContaining({
                Id: MOCK_DRAFT_RECORD.id,
                Name: 'skill-returns',
                Description__c: 'Updated description'
            })
        });
    });

    it('confirms and deletes a skill via deleteRecord', async () => {
        deleteRecord.mockResolvedValue();
        const el = build(MOCK_DRAFT_RECORD);
        await flushPromises();

        buttonByLabel(el, 'Delete').click();
        await flushPromises();

        const confirmBtn = buttonByLabel(el, 'Delete skill');
        expect(confirmBtn).not.toBeUndefined();
        confirmBtn.click();
        await flushPromises();

        expect(deleteRecord).toHaveBeenCalledWith(MOCK_DRAFT_RECORD.id);
    });
});
