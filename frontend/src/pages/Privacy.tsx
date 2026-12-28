import { useSiteInfo } from '../siteInfo';

/** Les informations légales viennent du .env du serveur (variables LEGAL_*), pas du code. */
export default function Privacy() {
  const { legal, retention } = useSiteInfo();
  const missing = <em className="muted">[à compléter]</em>;
  return (
    <section className="page narrow prose">
      <h1>Confidentialité &amp; mentions légales</h1>

      <h2>Éditeur et responsable du traitement</h2>
      <p>
        {legal.name ?? missing}, photographe
        {legal.status && <> — {legal.status}</>}
        <br />
        SIRET : {legal.siret ?? missing}
        <br />
        Adresse : {legal.address ?? missing}
        <br />
        Contact : {legal.email ? <a href={`mailto:${legal.email}`}>{legal.email}</a> : <a href="/contact">formulaire de contact</a>}
      </p>
      <h2>Hébergeur</h2>
      <p>
        {legal.hostName ?? missing}
        {legal.hostAddress && <> — {legal.hostAddress}</>}
        {legal.hostPhone && <> — {legal.hostPhone}</>}
        <br />
        Serveurs et stockage des photos situés dans l'Union européenne.
      </p>

      <h2>Données collectées et finalités</h2>
      <ul>
        <li>
          <strong>Formulaire de contact / messagerie</strong> : nom, e-mail, messages. Finalité : répondre à votre
          demande. Base légale : votre consentement (art. 6-1-a RGPD).
        </li>
        <li>
          <strong>Galeries clients</strong> : photos de la séance, nom et e-mail du client, dates de première et de
          dernière consultation de la galerie. Finalité : exécution de la prestation (art. 6-1-b RGPD).
        </li>
        <li>
          <strong>Sécurité</strong> : l'adresse IP est utilisée de façon transitoire, en mémoire, pour limiter les
          tentatives abusives. Elle n'est pas enregistrée dans les journaux (intérêt légitime, art. 6-1-f).
        </li>
      </ul>

      <h2>Durées de conservation</h2>
      <ul>
        <li>Conversations : supprimées automatiquement {retention.conversationMonths} mois après le dernier message.</li>
        <li>
          Galeries clients : supprimées automatiquement {retention.galleryDaysAfterExpiry} jours après leur date
          d'expiration.
        </li>
      </ul>

      <h2>Destinataires</h2>
      <p>
        Vos données ne sont ni vendues ni partagées. Seuls y accèdent le photographe et ses sous-traitants techniques
        (hébergement, stockage des images, envoi d'e-mails), tous situés dans l'UE.
      </p>

      <h2>Cookies</h2>
      <p>
        Ce site n'utilise ni traceur publicitaire ni outil de mesure d'audience. Seuls des cookies strictement
        nécessaires sont déposés : connexion à l'espace d'administration, et connexion d'un client à ses galeries après
        clic sur son lien e-mail (7 jours). Aucun consentement n'est donc requis.
      </p>

      <h2>Vos droits</h2>
      <p>
        Vous disposez d'un droit d'accès, de rectification, d'effacement, de portabilité et d'opposition. Depuis votre
        lien de conversation, vous pouvez exporter ou supprimer vous-même vos données. Pour toute autre demande, écrivez
        via le formulaire de contact. Vous pouvez aussi saisir la CNIL (www.cnil.fr).
      </p>

      <h2>Droit à l'image et droit d'auteur</h2>
      <p>
        Les photographies sont publiées avec l'accord écrit des personnes représentées. Toute reproduction sans
        autorisation est interdite. Pour demander le retrait d'une image vous représentant, contactez-moi.
      </p>
    </section>
  );
}
