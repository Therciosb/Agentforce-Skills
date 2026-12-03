import { LightningElement, api, wire } from 'lwc';
import { NavigationMixin } from 'lightning/navigation';
import {
    getRecord,
    getFieldValue,
    updateRecord,
    deleteRecord,
    notifyRecordUpdateAvailable
} from 'lightning/uiRecordApi';
import { ShowToastEvent } from 'lightning/platformShowToastEvent';
import ID_FIELD from '@salesforce/schema/Agent_Skills_Repo__c.Id';
import NAME from '@salesforce/schema/Agent_Skills_Repo__c.Name';
import TYPE from '@salesforce/schema/Agent_Skills_Repo__c.Type__c';
import STATUS from '@salesforce/schema/Agent_Skills_Repo__c.Status__c';
import VERSION from '@salesforce/schema/Agent_Skills_Repo__c.Version__c';
import LOCALE from '@salesforce/schema/Agent_Skills_Repo__c.Locale__c';
import PRIORITY from '@salesforce/schema/Agent_Skills_Repo__c.Priority__c';
import DESCRIPTION from '@salesforce/schema/Agent_Skills_Repo__c.Description__c';
import WHEN_TO_USE from '@salesforce/schema/Agent_Skills_Repo__c.WhenToUse__c';
import INSTRUCTION_BODY from '@salesforce/schema/Agent_Skills_Repo__c.InstructionBody__c';
import REFERENCES from '@salesforce/schema/Agent_Skills_Repo__c.References__c';

const FIELDS = [
    NAME, TYPE, STATUS, VERSION, LOCALE, PRIORITY,
    DESCRIPTION, WHEN_TO_USE, INSTRUCTION_BODY, REFERENCES
];

const TYPE_META = {
    Role: { label: 'Role', icon: 'utility:user' },
    Core_Skill: { label: 'Core skill', icon: 'utility:layers' },
    Skill: { label: 'Skill', icon: 'utility:knowledge_base' },
    Workflow: { label: 'Workflow', icon: 'utility:flow' }
};

const TYPE_OPTIONS = [
    { label: 'Role', value: 'Role' },
    { label: 'Core Skill', value: 'Core_Skill' },
    { label: 'Skill', value: 'Skill' },
    { label: 'Workflow', value: 'Workflow' }
];

const STATUS_OPTIONS = [
    { label: 'Draft', value: 'Draft' },
    { label: 'Review', value: 'Review' },
    { label: 'Active', value: 'active' },
    { label: 'Deprecated', value: 'deprecated' }
];

export default class SkillRecordView extends NavigationMixin(LightningElement) {
    @api recordId;
    record;
    error;
    actionError;
    isEditing = false;
    saving = false;
    activating = false;
    confirmingDelete = false;
    deleting = false;
    draft = {};

    typeOptions = TYPE_OPTIONS;
    statusOptions = STATUS_OPTIONS;

    @wire(getRecord, { recordId: '$recordId', fields: FIELDS })
    wiredRecord({ data, error }) {
        if (data) {
            this.record = data;
            this.error = undefined;
        } else if (error) {
            this.error = this.extractError(error, 'Unable to load this skill.');
        }
    }

    get loaded() {
        return this.record != null;
    }

    get name() {
        return getFieldValue(this.record, NAME);
    }

    get typeValue() {
        return getFieldValue(this.record, TYPE);
    }

    get typeMeta() {
        const t = this.typeValue;
        return TYPE_META[t] || { label: t || 'Record', icon: 'utility:record' };
    }

    get statusValue() {
        return getFieldValue(this.record, STATUS) || '';
    }

    get isActive() {
        return this.statusValue === 'active';
    }

    get isDraft() {
        return this.statusValue.toLowerCase() === 'draft';
    }

    get isDeprecated() {
        return this.statusValue.toLowerCase() === 'deprecated';
    }

    get statusLabel() {
        if (this.isActive) {
            return 'Active';
        }
        if (this.isDeprecated) {
            return 'Deprecated';
        }
        return this.statusValue || 'Unknown';
    }

    get statusClass() {
        if (this.isActive) {
            return 'pill pill--active';
        }
        if (this.isDeprecated) {
            return 'pill pill--deprecated';
        }
        return 'pill pill--draft';
    }

    get metaItems() {
        return [
            { key: 'version', label: 'Version', value: getFieldValue(this.record, VERSION) || '—' },
            { key: 'locale', label: 'Locale', value: getFieldValue(this.record, LOCALE) || '—' },
            {
                key: 'priority',
                label: 'Priority',
                value: this.formatPriority(getFieldValue(this.record, PRIORITY))
            }
        ];
    }

    formatPriority(p) {
        return p === null || p === undefined ? '—' : String(p);
    }

    get description() {
        return getFieldValue(this.record, DESCRIPTION);
    }

    get whenToUse() {
        return getFieldValue(this.record, WHEN_TO_USE);
    }

    get instructionBody() {
        return getFieldValue(this.record, INSTRUCTION_BODY);
    }

    get references() {
        const raw = getFieldValue(this.record, REFERENCES);
        if (!raw) {
            return [];
        }
        return raw
            .split(',')
            .map((r) => r.trim())
            .filter((r) => r.length > 0)
            .map((r) => ({ name: r }));
    }

    get hasReferences() {
        return this.references.length > 0;
    }

    get busy() {
        return this.saving || this.activating || this.deleting;
    }

    get activateLabel() {
        return this.activating ? 'Activating…' : 'Activate';
    }

    get saveLabel() {
        return this.saving ? 'Saving…' : 'Save';
    }

    get deleteConfirmLabel() {
        return this.deleting ? 'Deleting…' : 'Delete skill';
    }

    handleStartEdit() {
        const priorityVal = getFieldValue(this.record, PRIORITY);
        this.draft = {
            name: getFieldValue(this.record, NAME) || '',
            type: getFieldValue(this.record, TYPE) || 'Skill',
            status: getFieldValue(this.record, STATUS) || 'Draft',
            version: getFieldValue(this.record, VERSION) || '',
            locale: getFieldValue(this.record, LOCALE) || '',
            priority: priorityVal === null || priorityVal === undefined ? '' : String(priorityVal),
            description: getFieldValue(this.record, DESCRIPTION) || '',
            whenToUse: getFieldValue(this.record, WHEN_TO_USE) || '',
            instructionBody: getFieldValue(this.record, INSTRUCTION_BODY) || '',
            references: getFieldValue(this.record, REFERENCES) || ''
        };
        this.actionError = undefined;
        this.isEditing = true;
    }

    handleCancelEdit() {
        this.isEditing = false;
        this.actionError = undefined;
    }

    handleFieldChange(event) {
        const field = event.currentTarget.dataset.field;
        this.draft = { ...this.draft, [field]: event.detail.value };
    }

    async handleSave() {
        const inputs = [...this.template.querySelectorAll('lightning-input, lightning-combobox, lightning-textarea')];
        const allValid = inputs.reduce((ok, el) => el.reportValidity() && ok, true);
        if (!allValid) {
            return;
        }

        const priorityRaw = (this.draft.priority || '').trim();
        const priorityVal = priorityRaw === '' ? null : Number(priorityRaw);
        const normalizedRefs = (this.draft.references || '')
            .split(',')
            .map((r) => r.trim())
            .filter((r) => r.length > 0)
            .join(',');

        const fields = {
            [ID_FIELD.fieldApiName]: this.recordId,
            [NAME.fieldApiName]: (this.draft.name || '').trim(),
            [TYPE.fieldApiName]: this.draft.type,
            [STATUS.fieldApiName]: this.draft.status,
            [VERSION.fieldApiName]: (this.draft.version || '').trim(),
            [LOCALE.fieldApiName]: (this.draft.locale || '').trim(),
            [PRIORITY.fieldApiName]: priorityVal,
            [DESCRIPTION.fieldApiName]: this.draft.description,
            [WHEN_TO_USE.fieldApiName]: this.draft.whenToUse,
            [INSTRUCTION_BODY.fieldApiName]: this.draft.instructionBody,
            [REFERENCES.fieldApiName]: normalizedRefs
        };

        this.saving = true;
        this.actionError = undefined;
        try {
            await updateRecord({ fields });
            await notifyRecordUpdateAvailable([{ recordId: this.recordId }]);
            this.isEditing = false;
            this.showToast('Skill saved', `"${fields[NAME.fieldApiName]}" has been updated.`, 'success');
        } catch (err) {
            const msg = this.extractError(err, 'Unable to save this skill.');
            this.actionError = msg;
            this.showToast('Could not save skill', msg, 'error');
        } finally {
            this.saving = false;
        }
    }

    async handleActivate() {
        this.activating = true;
        this.actionError = undefined;
        try {
            const fields = {
                [ID_FIELD.fieldApiName]: this.recordId,
                [STATUS.fieldApiName]: 'active'
            };
            await updateRecord({ fields });
            await notifyRecordUpdateAvailable([{ recordId: this.recordId }]);
            this.showToast('Skill activated', `"${this.name}" is now active.`, 'success');
        } catch (err) {
            const msg = this.extractError(err, 'Unable to activate this skill.');
            this.actionError = msg;
            this.showToast('Could not activate skill', msg, 'error');
        } finally {
            this.activating = false;
        }
    }

    handleRequestDelete() {
        this.actionError = undefined;
        this.confirmingDelete = true;
    }

    handleCancelDelete() {
        this.confirmingDelete = false;
    }

    async handleConfirmDelete() {
        const deletedName = this.name;
        this.deleting = true;
        this.actionError = undefined;
        try {
            await deleteRecord(this.recordId);
            this.confirmingDelete = false;
            this.showToast('Skill deleted', `"${deletedName}" was deleted.`, 'success');
            this[NavigationMixin.Navigate]({
                type: 'standard__navItemPage',
                attributes: {
                    apiName: 'Agent_Skills_Browse'
                }
            });
        } catch (err) {
            const msg = this.extractError(err, 'Unable to delete this skill.');
            this.actionError = msg;
            this.confirmingDelete = false;
            this.showToast('Could not delete skill', msg, 'error');
        } finally {
            this.deleting = false;
        }
    }

    showToast(title, message, variant) {
        this.dispatchEvent(new ShowToastEvent({ title, message, variant }));
    }

    extractError(err, fallback) {
        if (!err) {
            return fallback;
        }
        const body = err.body;
        if (body) {
            if (body.output) {
                const fieldErrors = body.output.fieldErrors;
                if (fieldErrors) {
                    const firstKey = Object.keys(fieldErrors)[0];
                    if (firstKey && fieldErrors[firstKey] && fieldErrors[firstKey][0]) {
                        return fieldErrors[firstKey][0].message;
                    }
                }
                if (Array.isArray(body.output.errors) && body.output.errors.length > 0) {
                    return body.output.errors[0].message;
                }
            }
            if (typeof body.message === 'string' && body.message.trim()) {
                return body.message;
            }
        }
        return err.message || fallback;
    }
}
