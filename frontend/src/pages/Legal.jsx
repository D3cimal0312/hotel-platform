const PAGES = {
  privacy: {
    title: 'Privacy policy',
    paragraphs: [
      'This website is a demonstration project. No real bookings are made and no real hotel stays take place.',
      'If you create an account, your email address and a securely hashed password are stored so you can log in. Passwords are never stored in readable form.',
      'Bookings you make are stored so you can see and cancel them. You can ask for your account to be removed at any time by contacting the address in the footer.',
    ],
  },
  terms: {
    title: 'Terms of stay',
    paragraphs: [
      'This is a demonstration project, so nothing here is a contract for a real stay.',
      'In the demonstration, a booking can be cancelled while it is still confirmed. A stay that has been checked in cannot be cancelled.',
      'Prices are shown in Indian rupees and are calculated by the server from the room rate and the number of nights.',
    ],
  },
};

export function Legal({ page }) {
  const content = PAGES[page];
  return (
    <article className="legal">
      <h1>{content.title}</h1>
      {content.paragraphs.map((text) => <p key={text}>{text}</p>)}
    </article>
  );
}