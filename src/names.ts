// Owner-name grammar shared by every screen. "Me" (the default) reads as the second person.
export const isAnon = (owner: string) => !owner.trim() || owner.trim().toLowerCase() === 'me';

/** "Kai's" / "Your" */
export const possessive = (owner: string) => (isAnon(owner) ? 'Your' : `${owner.trim()}'s`);

/** "Kai" / "your friend" (use inside sentences about the owner, from a friend's view) */
export const friendRef = (owner: string) => (isAnon(owner) ? 'your friend' : owner.trim());
