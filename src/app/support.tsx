import { useRouter } from 'expo-router';

import { InfoPage } from '../components/InfoPage';
import { LinkButton } from '../components/ui';
import { SUPPORT, SUPPORT_EMAIL, SUPPORT_INTRO } from '../lib/supportPage';

/** Help and contact: the support address to give to the app stores. Open to everyone, signed in or not. */
export default function Support() {
  const router = useRouter();
  return (
    <InfoPage title="עזרה ויצירת קשר" intro={SUPPORT_INTRO} sections={SUPPORT} email={SUPPORT_EMAIL}>
      <LinkButton title="למדיניות הפרטיות" onPress={() => router.push('/privacy')} />
    </InfoPage>
  );
}
