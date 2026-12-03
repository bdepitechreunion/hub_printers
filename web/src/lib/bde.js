// Réservations au nom du BDE : faites par un admin (login = son email, pour le RLS),
// affichées sous le nom « BDE EPITECH » et hors quota personnel.
export const BDE_IDENTITY = { firstName: 'BDE', lastName: 'EPITECH' };

export function isBdeReservation(r) {
  return r?.firstName === BDE_IDENTITY.firstName && r?.lastName === BDE_IDENTITY.lastName;
}
