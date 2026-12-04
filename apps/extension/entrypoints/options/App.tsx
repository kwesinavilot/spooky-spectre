import { AppShell, Button, Card, SectionCard, TextInput } from '@specter/ui';
import { useSettings } from '../../src/store/settings';
import { openTab } from '../../src/nav';
import { SiteAccess } from './SiteAccess';
import { DataSection } from '../../src/ui/DataSection';
import { ExcludedSites } from '../../src/ui/ExcludedSites';

export default function App() {
  const providerId = useSettings((s) => s.providerId);
  const setProviderId = useSettings((s) => s.setProviderId);

  return (
    <AppShell title="Options" onHelp={() => openTab('help')}>
      <div className="space-y-4">
        <SectionCard title="AI provider">
          <p className="mb-2 text-muted">
            Choose a provider and add your key. The key stays only in this browser.
          </p>
          <TextInput
            label="Provider"
            value={providerId ?? ''}
            onChange={(e) => setProviderId(e.target.value)}
            placeholder="openai, anthropic, gemini, deepseek, mistral, grok, groq, ollama, or none"
          />
        </SectionCard>
        <SectionCard title="Haunting level">
          <p className="text-muted">
            Possessed, Immersive, Subtle or Quiet. Change it in the side panel's Settings, with automatic findings.
          </p>
        </SectionCard>
        <SiteAccess />
        <Card>
          <ExcludedSites />
        </Card>
        <SectionCard title="Your data">
          <DataSection />
        </SectionCard>
        <SectionCard title="Replay onboarding">
          <Button variant="quiet" onClick={() => openTab('onboarding')}>
            Replay onboarding
          </Button>
        </SectionCard>
      </div>
    </AppShell>
  );
}
