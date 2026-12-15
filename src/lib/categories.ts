export interface CategoryDefinition {
  slug: string;
  name: string;
  description: string;
  sortOrder: number;
  titleKeywords: string[];
  skillKeywords: string[];
  synonyms: string[];
}

export const DEFAULT_JOB_CATEGORIES: CategoryDefinition[] = [
  {
    slug: "ai-ml",
    name: "Artificial Intelligence & Machine Learning",
    description: "AI Engineering, Machine Learning, Deep Learning, LLMs, NLP, Computer Vision, MLOps, and Data Science roles.",
    sortOrder: 1,
    titleKeywords: [
      "AI Engineer", "Machine Learning Engineer", "AI/ML Developer", "ML Engineer",
      "Deep Learning Engineer", "NLP Engineer", "Computer Vision Engineer",
      "Generative AI Engineer", "LLM Engineer", "AI Research Engineer",
      "MLOps Engineer", "Data Scientist", "Applied Scientist",
      "AI Research Scientist", "Prompt Engineer", "Robotics AI Engineer",
      "Machine Learning", "Artificial Intelligence"
    ],
    skillKeywords: [
      "Python", "PyTorch", "TensorFlow", "Scikit-Learn", "LangChain", "LlamaIndex",
      "Transformers", "Hugging Face", "LLM", "RAG", "Fine-tuning", "CUDA",
      "OpenAI", "Computer Vision", "NLP", "MLflow", "Kubeflow", "Ray", "Vertex AI",
      "SageMaker", "Pandas", "NumPy", "Reinforcement Learning", "Vector Database"
    ],
    synonyms: ["artificial intelligence", "machine learning", "ml", "genai", "generative ai", "llm", "deep learning", "data science"]
  },
  {
    slug: "cybersecurity",
    name: "Cybersecurity",
    description: "SOC Analysts, Security Engineers, Penetration Testing, AppSec, Cloud Security, IAM, GRC, and Incident Response.",
    sortOrder: 2,
    titleKeywords: [
      "Cybersecurity Analyst", "SOC Analyst", "SOC Analyst L1", "SOC Analyst L2", "SOC Analyst L3",
      "Security Engineer", "Information Security Analyst", "Security Operations Engineer",
      "Threat Intelligence Analyst", "Incident Response Analyst", "Penetration Tester",
      "Ethical Hacker", "Vulnerability Management Analyst", "Cloud Security Engineer",
      "Application Security Engineer", "AppSec Engineer", "Network Security Engineer",
      "IAM Engineer", "GRC Analyst", "Security Consultant", "Digital Forensics Analyst",
      "Detection Engineer", "Security Architect", "SIEM Engineer", "Vulnerability Researcher",
      "Cyber Security", "InfoSec", "Information Security"
    ],
    skillKeywords: [
      "SIEM", "Splunk", "Microsoft Sentinel", "QRadar", "CrowdStrike", "EDR", "XDR",
      "SOAR", "MITRE ATT&CK", "NIST", "ISO 27001", "SOC 2", "OWASP", "Burp Suite",
      "Metasploit", "Nessus", "Qualys", "Wireshark", "IAM", "Okta", "Zero Trust",
      "Cloud Security", "AWS Security", "Penetration Testing", "Incident Response",
      "Threat Hunting", "Vulnerability Management", "DevSecOps", "PKI", "Firewall"
    ],
    synonyms: ["cybersecurity", "cyber security", "infosec", "soc", "appsec", "devsecops", "threat intelligence", "penetration testing"]
  },
  {
    slug: "cloud-devops",
    name: "Cloud Computing & DevOps",
    description: "AWS, Azure, GCP, DevOps, SRE, Platform Engineering, Kubernetes, CI/CD, and Cloud Infrastructure roles.",
    sortOrder: 3,
    titleKeywords: [
      "Cloud Engineer", "AWS Engineer", "Azure Engineer", "Google Cloud Engineer",
      "GCP Engineer", "DevOps Engineer", "Site Reliability Engineer", "SRE",
      "Platform Engineer", "Kubernetes Engineer", "Infrastructure Engineer",
      "Cloud Architect", "CI/CD Engineer", "Release Engineer", "Cloud Infrastructure"
    ],
    skillKeywords: [
      "AWS", "Azure", "GCP", "Google Cloud", "Kubernetes", "Docker", "Terraform",
      "OpenTofu", "Ansible", "Helm", "CI/CD", "GitHub Actions", "GitLab CI",
      "Jenkins", "ArgoCD", "Prometheus", "Grafana", "Datadog", "Linux", "Bash",
      "CloudFormation", "Istio", "Serverless", "FinOps", "Pulumi"
    ],
    synonyms: ["cloud", "devops", "sre", "site reliability", "platform engineering", "infrastructure", "kubernetes"]
  },
  {
    slug: "software-development",
    name: "Software Development",
    description: "Full Stack, Backend, Frontend, Mobile, Systems, and Software Architecture across web and native stacks.",
    sortOrder: 4,
    titleKeywords: [
      "Software Engineer", "Software Developer", "Full Stack Developer", "Full Stack Engineer",
      "Frontend Developer", "Frontend Engineer", "Backend Developer", "Backend Engineer",
      "React Developer", "Angular Developer", "Node.js Developer", "Python Developer",
      "Java Developer", ".NET Developer", "Mobile Application Developer", "Mobile Developer",
      "Flutter Developer", "Android Developer", "iOS Developer", "API Developer",
      "Software Architect", "Staff Engineer", "Principal Engineer", "Web Developer"
    ],
    skillKeywords: [
      "TypeScript", "JavaScript", "React", "Next.js", "Angular", "Vue.js", "Node.js",
      "Python", "Java", "Spring Boot", "C#", ".NET", "Go", "Golang", "Rust", "Ruby on Rails",
      "PHP", "Swift", "Kotlin", "Flutter", "React Native", "GraphQL", "REST API",
      "Microservices", "PostgreSQL", "Redis", "Git", "Docker", "Testing"
    ],
    synonyms: ["software engineering", "swe", "full stack", "fullstack", "frontend", "backend", "developer", "programmer"]
  },
  {
    slug: "data-engineering",
    name: "Data Engineering & Analytics",
    description: "Data Pipelines, Analytics Engineering, Business Intelligence, Big Data, ETL, and Database Administration.",
    sortOrder: 5,
    titleKeywords: [
      "Data Engineer", "Data Analyst", "Business Intelligence Analyst", "BI Analyst",
      "Analytics Engineer", "Database Administrator", "DBA", "Big Data Engineer",
      "ETL Developer", "Data Architect", "Data Platform Engineer", "BI Developer"
    ],
    skillKeywords: [
      "SQL", "PostgreSQL", "Snowflake", "Databricks", "Apache Spark", "Kafka",
      "dbt", "Airflow", "BigQuery", "Redshift", "Power BI", "Tableau", "Looker",
      "ETL", "ELT", "Python", "Data Warehousing", "Delta Lake", "Iceberg", "Oracle"
    ],
    synonyms: ["data engineering", "analytics", "business intelligence", "bi", "etl", "data warehouse", "dba"]
  },
  {
    slug: "networking-it",
    name: "Networking & IT",
    description: "Network Engineering, Systems Administration, Linux Administration, IT Infrastructure, and Enterprise Support.",
    sortOrder: 6,
    titleKeywords: [
      "Network Engineer", "System Administrator", "Systems Administrator", "Linux Administrator",
      "IT Support Engineer", "Infrastructure Specialist", "Technical Support Engineer",
      "IT Operations Analyst", "Help Desk Analyst", "IT Specialist", "NOC Engineer",
      "Enterprise Systems Engineer", "Windows Administrator"
    ],
    skillKeywords: [
      "Cisco", "BGP", "OSPF", "TCP/IP", "DNS", "DHCP", "VPN", "VLAN", "Fortinet",
      "Palo Alto", "Linux", "Active Directory", "Microsoft 365", "Intune", "VMware",
      "Hyper-V", "ITIL", "ServiceNow", "PowerShell", "Routing", "Switching", "SD-WAN"
    ],
    synonyms: ["networking", "sysadmin", "system admin", "it support", "helpdesk", "noc", "infrastructure support"]
  }
];

/**
 * Classifies a job title + description into one of the primary category slugs.
 */
export function classifyJobCategory(title: string, description: string = "", skills: string[] = []): string {
  const titleLower = title.toLowerCase();
  const fullLower = `${title} ${description} ${skills.join(" ")}`.toLowerCase();

  let bestSlug = "software-development";
  let bestScore = 0;

  for (const cat of DEFAULT_JOB_CATEGORIES) {
    let score = 0;
    for (const tk of cat.titleKeywords) {
      const k = tk.toLowerCase();
      if (titleLower.includes(k)) {
        score += 12;
      } else if (fullLower.includes(k)) {
        score += 3;
      }
    }
    for (const sk of cat.skillKeywords) {
      const s = sk.toLowerCase();
      if (s.length <= 2) continue;
      if (fullLower.includes(s)) score += 1.5;
    }

    // Priority tie-breaker boost for specialized security/AI titles
    if (cat.slug === "cybersecurity" && /\b(security|soc|pentest|penetration|threat|cyber|infosec|iam|grc|siem|appsec)\b/i.test(titleLower)) {
      score += 15;
    }
    if (cat.slug === "ai-ml" && /\b(ai|ml|machine learning|deep learning|llm|nlp|computer vision|data scientist|generative)\b/i.test(titleLower)) {
      score += 15;
    }
    if (cat.slug === "cloud-devops" && /\b(cloud|devops|sre|reliability|platform|kubernetes|infrastructure)\b/i.test(titleLower)) {
      score += 10;
    }
    if (cat.slug === "data-engineering" && /\b(data engineer|data analyst|analytics engineer|business intelligence|bi |etl|dba|database administrator)\b/i.test(titleLower)) {
      score += 12;
    }
    if (cat.slug === "networking-it" && /\b(network engineer|sysadmin|system administrator|linux admin|it support|technical support|it operations|noc)\b/i.test(titleLower)) {
      score += 12;
    }

    if (score > bestScore) {
      bestScore = score;
      bestSlug = cat.slug;
    }
  }

  return bestSlug;
}

/**
 * Expands a search query with domain synonyms so searching "SOC Analyst" or "AppSec"
 * also matches related titles cleanly.
 */
export function expandSearchSynonyms(query: string): string[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const terms = new Set<string>([q]);

  const synonymGroups: string[][] = [
    ["cybersecurity", "cyber security", "infosec", "information security", "security analyst"],
    ["soc analyst", "security operations", "detection engineer", "incident response", "siem"],
    ["appsec", "application security", "devsecops"],
    ["ai engineer", "machine learning engineer", "ml engineer", "ai/ml", "generative ai", "llm engineer"],
    ["data scientist", "applied scientist", "machine learning"],
    ["devops", "site reliability", "sre", "platform engineer", "cloud engineer"],
    ["full stack", "fullstack", "software engineer", "software developer"],
    ["frontend", "front-end", "react developer", "ui engineer"],
    ["backend", "back-end", "api developer", "server engineer"],
    ["network engineer", "network security", "noc", "system administrator", "sysadmin"],
  ];

  for (const group of synonymGroups) {
    if (group.some(item => q.includes(item) || item.includes(q))) {
      group.forEach(item => terms.add(item));
    }
  }

  return Array.from(terms);
}
