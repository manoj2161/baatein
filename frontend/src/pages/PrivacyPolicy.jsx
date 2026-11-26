import { useEffect } from "react";

const sections = [
  {
    title: "1. Information We Collect",
    content: (
      <>
        <p>
          When you use Baatein, we may collect and store the following
          information:
        </p>
        <ul>
          <li>
            <strong>Account information:</strong> Username, email address,
            password hash, and full name.
          </li>
          <li>
            <strong>Profile information:</strong> Profile picture, biography,
            status, and optional phone number.
          </li>
          <li>
            <strong>Social information:</strong> Followers, following, follow
            requests, close friends, blocked accounts, and restricted accounts.
          </li>
          <li>
            <strong>User content:</strong> Posts, captions, images, videos,
            stories, comments, replies, reactions, and Unsent entries.
          </li>
          <li>
            <strong>Messages:</strong> Message text, images, videos, sender
            information, conversation references, and read status.
          </li>
          <li>
            <strong>App preferences:</strong> Privacy settings, notification
            preferences where applicable, hidden words, and messaging
            permissions.
          </li>
          <li>
            <strong>Activity information:</strong> Last-seen information, story
            views, and timestamps associated with account activity and content.
          </li>
        </ul>
        <p>
          Some information, such as your phone number, is optional. Phone
          numbers are not SMS-verified by the current implementation.
        </p>
      </>
    ),
  },
  {
    title: "2. How We Use Your Information",
    content: (
      <>
        <p>We use collected information to:</p>
        <ul>
          <li>Create and manage user accounts.</li>
          <li>Authenticate users and protect account access.</li>
          <li>Display profiles, posts, stories, and social connections.</li>
          <li>Enable private messaging and media sharing.</li>
          <li>Provide Unsent posts, anonymous replies, and reactions.</li>
          <li>
            Deliver notifications about likes, comments, follows, and follow
            requests.
          </li>
          <li>Apply privacy settings, blocking, and account restrictions.</li>
          <li>Process account changes and email verification.</li>
          <li>Maintain, troubleshoot, and improve the application.</li>
        </ul>
      </>
    ),
  },
  {
    title: "3. Anonymous Posts and Replies",
    content: (
      <>
        <p>
          Baatein includes a feature called <strong>The Unsent</strong>, which
          allows users to publish content anonymously or with other visibility
          options.
        </p>
        <p>
          When you publish an anonymous Unsent entry or reply, your identity is
          hidden from other users through the application's interface.
        </p>
        <p>
          <strong>Anonymous does not mean unidentifiable to Baatein.</strong>{" "}
          Our systems retain the account association for content submitted by
          users, including anonymous content.
        </p>
        <p>
          We cannot guarantee that information included in the content itself
          will not reveal your identity.
        </p>
      </>
    ),
  },
  {
    title: "4. Messages and Conversations",
    content: (
      <>
        <p>
          Baatein allows users to exchange text messages, images, and videos.
        </p>
        <p>
          Message and conversation information is stored to provide messaging
          functionality, including delivery, conversation history, and read
          receipts where enabled.
        </p>
        <p>
          Users may delete messages for themselves or request deletion for
          everyone where the feature is available. Deleting a conversation from
          your inbox does not necessarily delete the underlying conversation or
          messages.
        </p>
        <p>
          Baatein does not currently claim end-to-end encryption for private
          messages. Do not share information through messages that you do not
          want stored or accessible to the service.
        </p>
      </>
    ),
  },
  {
    title: "5. Stories and Media",
    content: (
      <>
        <p>
          Users can upload profile pictures, post images and videos, story
          media, and message attachments.
        </p>
        <p>
          Uploaded media is handled using Cloudinary. Media may be associated
          with your account or the content where it was uploaded.
        </p>
        <p>
          Stories are designed to expire after 24 hours. Their database records
          are scheduled for automatic expiry cleanup, which may not happen at
          the exact 24-hour mark.
        </p>
        <p>
          Story audiences and visibility depend on the available account privacy
          settings.
        </p>
      </>
    ),
  },
  {
    title: "6. When We Share Information",
    content: (
      <>
        <p>
          We do not make your private account information publicly available
          intentionally. Information may be shared in these circumstances:
        </p>
        <ul>
          <li>
            <strong>With other users:</strong> Information and content you
            choose to publish, subject to your visibility and privacy settings.
          </li>
          <li>
            <strong>Service providers:</strong> With providers that help operate
            Baatein, such as database hosting, media storage, application
            hosting, and email delivery services.
          </li>
          <li>
            <strong>Legal requirements:</strong> Where disclosure is required by
            applicable law or a valid legal request.
          </li>
          <li>
            <strong>Safety and protection:</strong> Where reasonably necessary
            to protect users, the service, or the rights and safety of others.
          </li>
        </ul>
        <p>
          We do not sell your personal information as part of the application's
          intended operation.
        </p>
      </>
    ),
  },
  {
    title: "7. Third-Party Services",
    content: (
      <>
        <p>Baatein uses third-party services to operate its features:</p>
        <ul>
          <li>
            <strong>MongoDB Atlas:</strong> Database storage for account
            information, posts, messages, and other application records.
          </li>
          <li>
            <strong>Cloudinary:</strong> Uploading and storing profile pictures,
            post media, stories, and message attachments.
          </li>
          <li>
            <strong>Brevo:</strong> Sending email-change verification messages.
          </li>
          <li>
            <strong>Render:</strong> Hosting the application's backend services.
          </li>
        </ul>
        <p>
          These providers may process information as necessary to provide their
          services. Their processing is also subject to their respective privacy
          policies and terms.
        </p>
      </>
    ),
  },
  {
    title: "8. Data Retention and Account Deletion",
    content: (
      <>
        <p>
          You can request account deletion through the account settings
          available in Baatein.
        </p>
        <p>When an account is deleted, the current implementation:</p>
        <ul>
          <li>Removes the account's posts and stories.</li>
          <li>
            Attempts to delete associated post, story, and profile-picture media
            from Cloudinary.
          </li>
          <li>Removes the account's likes and comments from other posts.</li>
          <li>
            Removes relevant notifications, social relationships, and Unsent
            content, replies, and reactions.
          </li>
          <li>
            Anonymizes the user record by replacing identifying account details.
          </li>
        </ul>
        <p>
          <strong>Important:</strong> Conversation records and messages are
          retained when an account is deleted so that existing conversation
          references remain valid. Message content and associated media may
          therefore remain after account deletion.
        </p>
        <p>
          Deletion requests involving third-party storage may also be subject to
          processing delays or technical limitations. The application does not
          currently promise immediate removal of every copy or backup held by
          service providers.
        </p>
      </>
    ),
  },
  {
    title: "9. Account Security",
    content: (
      <>
        <p>
          Passwords are hashed before being stored in our database.
          Authentication uses signed tokens, and the web application uses
          HTTP-only cookies.
        </p>
        <p>
          We take reasonable technical measures to protect account information.
          However, no online service or method of electronic storage can be
          guaranteed to be completely secure.
        </p>
        <p>
          Keep your login credentials private and contact us if you believe your
          account has been accessed without permission.
        </p>
      </>
    ),
  },
  {
    title: "10. Your Privacy Choices",
    content: (
      <>
        <p>
          Baatein provides settings that allow you to manage aspects of your
          privacy, including:
        </p>
        <ul>
          <li>Private account visibility.</li>
          <li>Who can message, comment, mention, or tag you.</li>
          <li>Activity status, last seen, and read receipts.</li>
          <li>Story audiences and close friends.</li>
          <li>Blocked and restricted accounts.</li>
          <li>Account profile information and email address.</li>
        </ul>
        <p>
          You can also contact us to ask about your personal information or
          request account deletion.
        </p>
      </>
    ),
  },
  {
    title: "11. Children's Privacy",
    content: (
      <>
        <p>
          Baatein is not designed to knowingly collect personal information from
          children who are not legally permitted to use the service in their
          jurisdiction.
        </p>
        <p>
          If you believe a child has provided personal information to Baatein
          without appropriate authorization, please contact us so that we can
          review the situation.
        </p>
      </>
    ),
  },
  {
    title: "12. Changes to This Privacy Policy",
    content: (
      <p>
        We may update this Privacy Policy when our application, features, or
        data practices change. Updates will be published on this page with a
        revised effective date. Continued use of Baatein after an update means
        you acknowledge the revised policy.
      </p>
    ),
  },
  {
    title: "13. Contact Us",
    content: (
      <>
        <p>
          If you have questions about this Privacy Policy, your personal
          information, or account deletion, contact us:
        </p>
        <p>
          <strong>Baatein</strong>
        </p>
        <p>
          Email:{" "}
          <a
            className="font-medium underline underline-offset-4"
            href="mailto:manojjjj67@gmail.com"
          >
            manojjjj67@gmail.com
          </a>
        </p>
      </>
    ),
  },
];

export default function PrivacyPolicy() {
  useEffect(() => {
    document.title = "Privacy Policy | Baatein";
  }, []);

  return (
    <main className="min-h-screen bg-background px-4 py-12 text-foreground sm:px-6 lg:px-8">
      <div className="mx-auto max-w-3xl">
        <a
          href="/"
          className="inline-flex items-center gap-2 text-sm text-muted-foreground transition hover:text-foreground"
        >
          <span aria-hidden="true">←</span>
          Back to Baatein
        </a>

        <header className="mb-10 mt-10 border-b border-border pb-8">
          <p className="mb-3 text-sm font-semibold uppercase tracking-[0.2em] text-muted-foreground">
            Baatein
          </p>
          <h1 className="font-heading text-4xl font-bold tracking-tight sm:text-5xl">
            Privacy Policy
          </h1>
          <p className="mt-4 text-sm text-muted-foreground">
            Effective date: November 26, 2026
          </p>
          <p className="mt-5 leading-7 text-muted-foreground">
            This Privacy Policy explains how Baatein collects, uses, stores, and
            shares information when you use our application and services.
          </p>
        </header>

        <div className="space-y-9">
          {sections.map((section) => (
            <section key={section.title} className="space-y-3">
              <h2 className="font-heading text-xl font-semibold tracking-tight">
                {section.title}
              </h2>
              <div className="space-y-3 text-sm leading-7 text-muted-foreground [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-6 [&_strong]:font-semibold [&_strong]:text-foreground">
                {section.content}
              </div>
            </section>
          ))}
        </div>

        <footer className="mt-12 border-t border-border pt-6 text-center text-xs text-muted-foreground">
          © {new Date().getFullYear()} Baatein. All rights reserved.
        </footer>
      </div>
    </main>
  );
}
