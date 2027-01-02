/**
 * The catalog of the official unFIX cards (change `unfix-cards`, design D7): the one source of the
 * dialog, the gateway and the tests. Derived from `docs/business_needs/unfix/cartes/README.md` (which owns the card
 * texts; only the names the cards print are copied here). The files live under
 * `assets/cards/<language>/<deck>/` with the same file name in both languages; `catalog.test.ts`
 * keeps the two in step. The Dutch cards and the card backs are not bundled.
 */

export type CardLanguage = 'en' | 'fr'

export interface CardTitles {
	en: string
	fr: string
}

export interface Card {
	/** The number printed on the card, or null for the introduction card of a deck. */
	number: number | null
	/** The id of the deck (its directory name under `assets/cards/<language>/`). */
	deck: string
	/** The file name, the same in both languages. */
	file: string
	/** Whether an English and a French file exist (the three blank role cards have no French one). */
	en: boolean
	fr: boolean
	titles: CardTitles
}

export interface Deck {
	/** The directory name. */
	id: string
	names: CardTitles
	cards: readonly Card[]
}

function deck(id: string, names: CardTitles, rows: readonly Row[]): Deck {
	return {
		id,
		names,
		cards: rows.map(([number, file, en, fr, titleEn, titleFr]) => ({
			number,
			deck: id,
			file,
			en,
			fr,
			titles: { en: titleEn, fr: titleFr },
		})),
	}
}

type Row = readonly [
	number: number | null,
	file: string,
	en: boolean,
	fr: boolean,
	titleEn: string,
	titleFr: string,
]

export const DECKS: readonly Deck[] = [
	deck('crew-types', { en: 'Crew Types', fr: "Types d'équipes" }, [
		[null, '000-cover.png', true, true, 'Crew Types', "Types d'équipes"],
		[1, '001-value-stream-crew.png', true, true, 'Value Stream Crew', 'Chaîne de valeur'],
		[2, '002-governance-crew.png', true, true, 'Governance Crew', 'Gouvernance'],
		[3, '003-platform-crew.png', true, true, 'Platform Crew', 'Plateforme'],
		[4, '004-facilitation-crew.png', true, true, 'Facilitation Crew', 'Facilitation'],
		[5, '005-partnership-crew.png', true, true, 'Partnership Crew', 'Partenariats'],
		[6, '006-experience-crew.png', true, true, 'Experience Crew', 'Expérience client'],
		[7, '007-capability-crew.png', true, true, 'Capability Crew', 'Spécialistes'],
	]),
	deck('forum-types', { en: 'Forum Types', fr: 'Types de Forums' }, [
		[null, '000-cover.png', true, true, 'Forum Types', 'Types de Forums'],
		[56, '056-functional.png', true, true, 'Functional', 'Fonctionnel'],
		[57, '057-product.png', true, true, 'Product', 'Produit'],
		[58, '058-market.png', true, true, 'Market', 'Marché'],
		[59, '059-channel.png', true, true, 'Channel', 'Canal de distribution'],
		[60, '060-business-model.png', true, true, 'Business Model', 'Business Model'],
		[61, '061-customer-journey.png', true, true, 'Customer Journey', 'Expérience utilisateur'],
		[62, '062-regional.png', true, true, 'Regional', 'Régional'],
		[63, '063-technological.png', true, true, 'Technological', 'Technologique'],
		[64, '064-seasonal.png', true, true, 'Seasonal', 'Saisonnier'],
		[208, '208-organizational.png', true, true, 'Organizational', 'Organisationnel'],
	]),
	deck('base-types', { en: 'Base Types', fr: 'Types de Base' }, [
		[null, '000-cover.png', true, true, 'Base Types', 'Types de Base'],
		[115, '115-fully-integrated-base.png', true, true, 'Fully Integrated', 'Intégrée'],
		[116, '116-strongly-aligned-base.png', true, true, 'Strongly Aligned', 'Fortement alignée'],
		[117, '117-loosely-aligned-base.png', true, true, 'Loosely Aligned', 'Faiblement alignée'],
		[118, '118-fully-segregated-base.png', true, true, 'Fully Segregated', 'Fractionnée'],
	]),
	deck('dependency-breakers', { en: 'Dependency Breakers', fr: 'Brises-dépendances' }, [
		[null, '000-cover.png', true, true, 'Dependency Breakers', 'Brises-dépendances'],
		[36, '036-block.png', true, true, 'Block', 'Bloquer'],
		[37, '037-throttle.png', true, true, 'Throttle', 'Limiter'],
		[38, '038-prioritize.png', true, true, 'Prioritize', 'Prioriser'],
		[39, '039-visualize.png', true, true, 'Visualize', 'Visualiser'],
		[40, '040-flag.png', true, true, 'Flag', 'Marquer'],
		[41, '041-measure.png', true, true, 'Measure', 'Mesurer'],
		[42, '042-automate.png', true, true, 'Automate', 'Automatiser'],
		[43, '043-standardize.png', true, true, 'Standardize', 'Standardiser'],
		[44, '044-redesign.png', true, true, 'Redesign', 'Re-designer'],
		[45, '045-decouple.png', true, true, 'Decouple', 'Découpler'],
		[46, '046-toggle.png', true, true, 'Toggle', 'Rendre dynamique'],
		[47, '047-contain.png', true, true, 'Contain', 'Contenir'],
		[48, '048-coordinate.png', true, true, 'Coordinate', 'Coordonner'],
		[49, '049-attend.png', true, true, 'Attend', 'Participer'],
		[50, '050-reteam.png', true, true, 'Reteam', 'Réorganiser'],
		[51, '051-rotate.png', true, true, 'Rotate', 'Alterner'],
		[52, '052-swarm.png', true, true, 'Swarm', 'Regrouper'],
		[53, '053-volunteer.png', true, true, 'Volunteer', "S'engager"],
		[54, '054-formalize.png', true, true, 'Formalize', 'Normaliser'],
		[55, '055-self-service.png', true, true, 'Self-service', 'Self-service'],
	]),
	deck('role-attributes', { en: 'Role Attributes', fr: 'Attributs de rôle' }, [
		[null, '000-cover.png', true, true, 'Role Attributes', 'Attributs de rôle'],
		[119, '119-chief.png', true, true, 'Chief', 'Chef'],
		[120, '120-captain.png', true, true, 'Captain', 'Capitaine'],
		[121, '121-chair.png', true, true, 'Chair', 'Coordinateur'],
		[122, '122-enabler.png', true, true, 'Enabler', 'Facilitateur'],
		[123, '123-scribe.png', true, true, 'Scribe', 'Scribe'],
		[124, '124-envoy.png', true, true, 'Envoy', 'Émissaire'],
		[125, '125-agent.png', true, true, 'Agent', 'Agent'],
		[126, '126-guide.png', true, true, 'Guide', 'Guide'],
		[127, '127-producer.png', true, true, 'Producer', 'Producteur'],
		[128, '128-director.png', true, true, 'Director', 'Directeur'],
		[129, '129-guru.png', true, true, 'Guru', 'Gourou'],
		[130, '130-creator.png', true, true, 'Creator', 'Créateur'],
		[131, '131-performer.png', true, true, 'Performer', 'Interprète'],
		[132, '132-maven.png', true, true, 'Maven', 'Sage'],
		[133, '133-custodian.png', true, true, 'Custodian', 'Gardien'],
		[134, '134-inspector.png', true, true, 'Inspector', 'Inspecteur'],
		[135, '135-your-role-1.png', true, false, 'Your Role 1', 'Votre rôle 1'],
		[136, '136-your-role-2.png', true, false, 'Your Role 2', 'Votre rôle 2'],
		[137, '137-your-role-3.png', true, false, 'Your Role 3', 'Votre rôle 3'],
	]),
	deck('participation-levels', { en: 'Participation Levels', fr: 'Niveaux de participation' }, [
		[null, '000-cover.png', true, true, 'Participation Levels', 'Niveaux de participation'],
		[142, '142-leader.png', true, true, 'Leader (5)', 'Meneur (5)'],
		[143, '143-contributor.png', true, true, 'Contributor (4)', 'Contributeur (4)'],
		[144, '144-attendee.png', true, true, 'Attendee (3)', 'Participant (3)'],
		[145, '145-regular.png', true, true, 'Regular (2)', 'Adhérent (2)'],
		[146, '146-visitor.png', true, true, 'Visitor (1)', 'Visiteur (1)'],
		[147, '147-stranger.png', true, true, 'Stranger (0)', 'Étranger (0)'],
	]),
	deck('teaming-options', { en: 'Teaming Options', fr: "Compositions d'équipe" }, [
		[null, '000-cover.png', true, true, 'Teaming Options', "Compositions d'équipe"],
		[111, '111-steady-team.png', true, true, 'Steady Team', 'Stable'],
		[112, '112-dynamic-team.png', true, true, 'Dynamic Team', 'Dynamique'],
		[113, '113-mission-team.png', true, true, 'Mission Team', 'À mission'],
		[114, '114-liquid-team.png', true, true, 'Liquid Team', 'Fluide'],
	]),
	deck('time-commitments', { en: 'Time Commitments', fr: 'Engagements temporels' }, [
		[null, '000-cover.png', true, true, 'Time Commitments', 'Engagements temporels'],
		[138, '138-fixed.png', true, true, 'Fixed', 'Fixe'],
		[139, '139-flexible.png', true, true, 'Flexible', 'Flexible'],
		[140, '140-temporary.png', true, true, 'Temporary', 'Temporaire'],
		[141, '141-intermittent.png', true, true, 'Intermittent', 'Intermittent'],
	]),
]
