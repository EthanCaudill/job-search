// Computer-science job categories (the report's tabs), from the job title. Order matters.
// match.js drops 'IT & Support' roles and 'Other' roles that barely match the resume, so results stay CS-only.
export const CATEGORIES = ['Software Engineering', 'AI / ML', 'Data', 'DevOps & Cloud', 'QA & Testing', 'Security', 'IT & Support', 'Other'];
export function jobCategory(title = '') {
  const t = title.toLowerCase();
  if (/data (engineer|analyst|integration|scien|platform)|analytics|\betl\b|\bdba\b|database admin/.test(t)) return 'Data';
  if (/machine learning|\bml engineer|research engineer|forward deployed/.test(t)) return 'AI / ML';
  if (/full.?stack|front.?end|back.?end|\bweb\b|software (engineer|developer|engineering)|applications? developer|programmer|developer|wordpress|laravel|angular|react|product engineer|mobile|\bios\b|android|flutter|electron/.test(t))
    return 'Software Engineering';
  if (/\bqa\b|test|sdet|quality/.test(t)) return 'QA & Testing';
  if (/devops|\bsre\b|site reliability|cloud|platform|infrastructure|deployment|performance engineer/.test(t)) return 'DevOps & Cloud';
  if (/security engineer|application security|appsec|product security|cyber ?security engineer|security software|penetration|\bsoc\b/.test(t)) return 'Security';
  if (/support|help ?desk|technician|admin|network|\bit\b|cyber|security|linux|systems? engineer/.test(t)) return 'IT & Support';
  if (/\bai\b/.test(t)) return 'AI / ML';
  return 'Other';
}
