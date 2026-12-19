import * as React from 'npm:react@18.3.1'
import { Body, Container, Head, Heading, Html, Preview, Section, Text } from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'

interface Props { code?: string; date?: string }

const Email = ({ code = 'BR-XXXXXX', date = '' }: Props) => (
  <Html lang="fr" dir="ltr">
    <Head />
    <Preview>Code cadeau du soir : {code}</Preview>
    <Body style={main}>
      <Container style={container}>
        <Heading style={h1}>Code cadeau du soir {date}</Heading>
        <Text style={text}>Voici le code à publier dans le groupe :</Text>
        <Section style={box}><Text style={codeStyle}>{code}</Text></Section>
        <Text style={text}>Valable jusqu'à minuit (heure du Cameroun), pour les 100 premières personnes. Chacune reçoit une surprise de 100 à 700 FCFA, non retirable.</Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: Email,
  subject: (d: Record<string, any>) => `Code cadeau du soir : ${d.code ?? ''}`,
  displayName: 'Code cadeau du soir (admin)',
  previewData: { code: 'BR-7K4Q9P', date: '22/11' },
  to: 'jobelkom22@gmail.com',
} satisfies TemplateEntry

const main = { backgroundColor: '#ffffff', fontFamily: "'Plus Jakarta Sans', Arial, sans-serif" }
const container = { padding: '24px 28px' }
const h1 = { fontSize: '22px', color: '#111827' }
const text = { fontSize: '14px', color: '#4b5563', lineHeight: '22px' }
const box = { backgroundColor: '#f3f4f6', borderRadius: '16px', padding: '12px', textAlign: 'center' as const }
const codeStyle = { fontSize: '30px', fontWeight: 800, letterSpacing: '4px', color: '#111827', margin: 0 }
