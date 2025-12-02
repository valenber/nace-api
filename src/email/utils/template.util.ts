import { readFileSync } from 'fs';
import { join } from 'path';

export interface ParsedTemplate {
  subject: string;
  body: string;
  variables: string[];
}

export function parseTemplate(templateName: string): ParsedTemplate {
  const templatePath = join(
    __dirname,
    '..',
    'templates',
    `${templateName}.txt`,
  );

  let content: string;
  try {
    content = readFileSync(templatePath, 'utf-8');
  } catch {
    throw new Error(
      `Template file not found: ${templateName}.txt (${templatePath})`,
    );
  }

  // find the first blank line and split there (separates subject from body)
  const firstBlankLineMatch = content.match(/\n\s*\n/);
  if (!firstBlankLineMatch) {
    throw new Error(
      `Invalid template format in ${templateName}: Expected subject line, blank line, then body`,
    );
  }

  const firstBlankLineIndex = firstBlankLineMatch.index!;

  const parts = [
    content.substring(0, firstBlankLineIndex),
    content.substring(firstBlankLineIndex + firstBlankLineMatch[0].length),
  ];

  if (parts.length !== 2 || !parts[1]) {
    throw new Error(
      `Invalid template format in ${templateName}: Expected subject line, blank line, then body`,
    );
  }

  // extract subject (first line should be "Subject: ...")
  const subjectMatch = parts[0].match(/^Subject:\s*(.+)$/im);
  if (!subjectMatch) {
    throw new Error(
      `Template missing subject line in ${templateName}: First line must start with "Subject:"`,
    );
  }

  const subject = subjectMatch[1].trim();
  const body = parts[1].trim();

  // extract variables from template ({{variableName}} pattern)
  const variableMatches = body.matchAll(/\{\{(\w+)\}\}/g);
  const variables = Array.from(variableMatches, (m) => m[1]);

  return { subject, body, variables };
}

export function substituteVariables(
  template: ParsedTemplate,
  variables: Record<string, string>,
): { subject: string; body: string } {
  let body = template.body;
  let subject = template.subject;

  // check all required variables are provided
  for (const varName of template.variables) {
    if (!(varName in variables)) {
      throw new Error(
        `Missing required template variable: ${varName}. Expected variables: ${template.variables.join(', ')}`,
      );
    }

    // replace all occurrences of {{varName}}
    const regex = new RegExp(`\\{\\{${varName}\\}\\}`, 'g');
    body = body.replace(regex, variables[varName]);
    subject = subject.replace(regex, variables[varName]);
  }

  return { subject, body };
}

export function validateTemplateExists(templateName: string): void {
  try {
    parseTemplate(templateName);
  } catch (error) {
    throw new Error(
      `Template validation failed for '${templateName}': ${(error as Error).message}`,
    );
  }
}
