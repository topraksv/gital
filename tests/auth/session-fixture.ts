/** For the kit's session test: one of this app's rows naming a photo Storage lacks (imported after its mocks). */
export const namePhoto: ((userId: string) => Promise<void>) | null = async () => {
  const [{ addScanned }, { createList }] = await Promise.all([import("../../src/data/items"), import("../../src/data/lists")]);
  const photo = "data:image/jpeg;base64,AA";
  await addScanned(await createList("Market"), { name: "süt", note: null, photo: { data: photo, thumb: photo } });
};
