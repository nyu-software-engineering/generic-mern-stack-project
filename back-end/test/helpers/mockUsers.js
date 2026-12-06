import { store } from "../../src/data/store.js";
import { serializePublicUser } from "../../src/shared/serializers.js";

export function seedIncompleteMockUser(id, name) {
  const user = {
    id,
    name,
    username: null,
    bio: "",
    location: "",
    imageUrl: "",
    interests: [],
    profileComplete: false,
  };
  store.users.push(user);
  return serializePublicUser(user);
}
