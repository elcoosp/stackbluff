import { useNavigation, type StackNavigationProp } from 'nitro-ui-navigation';
import { ScrollView, ScrollViewContent } from 'nitro-ui-renderer';
import { Button, Card, BodyText, MutedText, Screen, Subtitle, Title } from '../components/ui';
import type { SettingsRoutes } from '../lib/navigationMap';

type Nav = StackNavigationProp<SettingsRoutes>;

const SETTINGS_ENTRIES: { route: keyof SettingsRoutes; title: string; body: string }[] = [
  { route: 'SettingsAccount', title: 'Account', body: 'Profile, email and password.' },
  { route: 'SettingsAppearance', title: 'Appearance', body: 'Theme and table felt.' },
  { route: 'SettingsAudio', title: 'Audio', body: 'Sounds, music and spatial presets.' },
  { route: 'SettingsNotifications', title: 'Notifications', body: 'Push and email preferences.' },
  { route: 'SettingsPayments', title: 'Payments', body: 'Purchases and entitlements.' },
  { route: 'SettingsPrivacy', title: 'Privacy', body: 'Data export and deletion (GDPR).' },
  { route: 'SettingsTelegram', title: 'Telegram', body: 'Linked Telegram account.' },
];

export function SettingsIndexScreen() {
  const navigation = useNavigation<Nav>();
  return (
    <Screen>
      <Title>Settings</Title>
      <Subtitle>Account, table and privacy.</Subtitle>
      <ScrollView layout={{ flex: 1 }}>
        <ScrollViewContent>
          {SETTINGS_ENTRIES.map((e) => (
            <Card key={e.route}>
              <BodyText>{e.title}</BodyText>
              <MutedText>{e.body}</MutedText>
              <Button label="Open" onTap={() => navigation.push(e.route)} />
            </Card>
          ))}
        </ScrollViewContent>
      </ScrollView>
    </Screen>
  );
}

export function SettingsDetailScreen({ title, body }: { title: string; body: string }) {
  return (
    <Screen>
      <Title>{title}</Title>
      <Subtitle>{body}</Subtitle>
      <Card>
        <MutedText>Same options as the PWA settings page.</MutedText>
      </Card>
    </Screen>
  );
}
