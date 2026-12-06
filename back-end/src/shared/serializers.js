export function serializePublicUser(user) {
  const { id = user._id, name, username, bio, location, imageUrl, interests, profileComplete } = user;
  return { id, name, username, bio, location, imageUrl, interests, profileComplete };
}
