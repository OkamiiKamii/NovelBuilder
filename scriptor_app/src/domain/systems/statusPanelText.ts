// The words a Status Panel is written in (statusPanel.ts), apart, so the editor page can find panels without bundling
// the System's arithmetic.

export const panelHeader = '【Status Panel】';
export const nameLabel = 'Name';

/** Whether a paragraph's text is one line of a panel: 【…】 and nothing else. */
export const isPanelLine = (text: string): boolean => /^【[^【】]*】$/.test(text.trim());
