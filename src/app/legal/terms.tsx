import { LegalDocument } from '@/components/legal/legal-document';
import { SubScreen } from '@/components/navigation/sub-screen';
import { TERMS } from '@/content/legal';

/** Terms of Service. Outside the signed-in and auth groups, so it opens from either. */
export default function TermsScreen() {
  return (
    <SubScreen title={TERMS.title}>
      <LegalDocument document={TERMS} />
    </SubScreen>
  );
}
