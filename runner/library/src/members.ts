// TODO: "adress" is spelled wrong everywhere in this file
export type Member = { id: number; name: string; adress: string }

export function memberLabel(member: Member) {
  var label = member.name + ', ' + member.adress
  return label
}
