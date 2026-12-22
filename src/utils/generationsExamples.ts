// generationsExamples.ts
// Data structure for Languages 4 Generations showcase
// To add an example, add an object to the array.

export interface GenerationExample {
  id: string;
  category: string;
  child: {
    title: string;
    description: string;
    icon: string; // a name from src/utils/l4Icons.ts
    color: string; // Tailwind color class
  };
  adult: {
    title: string;
    description: string;
    icon: string;
    color: string;
  };
  connection: {
    text: string;
    icon: string;
  };
}

export const generationsExamples: GenerationExample[] = [
  {
    id: "vocabulary",
    category: "Vocabulary",
    child: {
      title: "School Words",
      description:
        "Desk, pencil, teacher, classroom - essential vocabulary for young learners",
      icon: "backpack",
      color: "bg-accent-400", // Bright orange for kids
    },
    adult: {
      title: "Work Words",
      description:
        "Meeting, schedule, project, leadership - professional language skills",
      icon: "briefcase",
      color: "bg-primary-800", // Dark teal for adults
    },
    connection: {
      text: "Daily Life Communication",
      icon: "chat",
    },
  },
  {
    id: "activities",
    category: "Activities",
    child: {
      title: "Play & Games",
      description:
        "Interactive games, playground activities, and fun challenges",
      icon: "kite",
      color: "bg-[#74a892]/30", // Light green for kids
    },
    adult: {
      title: "Traditional Practices",
      description:
        "Hunting, gathering, fishing - connecting language to land-based skills",
      icon: "fish",
      color: "bg-[#74a892]", // Full green for adults
    },
    connection: {
      text: "Seasonal Activities",
      icon: "leaf",
    },
  },
  {
    id: "stories",
    category: "Stories",
    child: {
      title: "Hero Stories & Legends",
      description:
        "Age-appropriate cultural stories with heroes and adventures",
      icon: "book",
      color: "bg-primary-300", // Light teal for kids
    },
    adult: {
      title: "Oral Histories",
      description:
        "Ceremonial knowledge, origin stories, and sacred narratives",
      icon: "voice",
      color: "bg-primary-900", // Deep teal for adults
    },
    connection: {
      text: "Cultural Heritage",
      icon: "roots",
    },
  },
  {
    id: "community",
    category: "Community",
    child: {
      title: "Family Roles",
      description:
        "Brother, grandmother, cousin - understanding kinship systems",
      icon: "family",
      color: "bg-accent-300", // Light orange for kids
    },
    adult: {
      title: "Leadership & Governance",
      description:
        "Council protocols, decision-making, community responsibility",
      icon: "council",
      color: "bg-accent-800", // Dark orange for adults
    },
    connection: {
      text: "Community Structure",
      icon: "lodge",
    },
  },
  {
    id: "cultural-practices",
    category: "Cultural Practices",
    child: {
      title: "Traditional Arts & Crafts",
      description: "Beadwork, pottery, weaving - hands-on cultural expression",
      icon: "pot",
      color: "bg-[#e5c185]", // Warm wheat color for kids
    },
    adult: {
      title: "Ceremonies & Protocols",
      description:
        "Sacred practices, seasonal ceremonies, and cultural protocols",
      icon: "fire",
      color: "bg-primary-950", // Darkest teal for adults
    },
    connection: {
      text: "Cultural Continuity",
      icon: "heart",
    },
  },
];

// Helper function to get a specific example by ID
export function getExampleById(id: string): GenerationExample | undefined {
  return generationsExamples.find((example) => example.id === id);
}

// Helper function to get total count (useful for animations)
export function getExamplesCount(): number {
  return generationsExamples.length;
}
