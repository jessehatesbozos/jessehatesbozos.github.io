/** A renderer applies absolute sample time; requestAnimationFrame never advances a person. */
export function applyCharacterSnapshot(snapshot, characters) {
  for (const entity of snapshot.entities) {
    const character = characters.get(entity.entityId);
    if (!character) continue;
    character.root.position.set(...entity.worldTransform.position);
    character.root.quaternion?.set(...entity.worldTransform.rotation);
    character.setClip(entity.metadata.animation);
    character.mixer.setTime(entity.metadata.animationTimeSeconds);
  }
}
