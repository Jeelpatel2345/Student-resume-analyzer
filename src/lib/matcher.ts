import { JobRecord, ResumeRecord } from "./types";
import { normalizeTitle } from "./normalizer";

export interface MatchEvaluation {
  overallScore: number;
  matchingSkills: string[];
  missingSkills: string[];
  relevantKeywords: string[];
  experienceMatch: string;
  educationMatch: string;
  explanation: string;
}

/**
 * Explainable AI Resume-to-Job Matching Engine.
 * Evaluates extracted resume skills, experience years, education, certifications,
 * and job description keywords without fabricating hiring probabilities.
 */
export function evaluateResumeJobMatch(resume: ResumeRecord, job: JobRecord): MatchEvaluation {
  const resumeSkills = Array.from(
    new Set([
      ...(resume.parsedData?.skills || []),
      ...(resume.parsedData?.technicalSkills || []),
    ])
  );
  const resumeSkillsLower = resumeSkills.map((s) => s.toLowerCase());
  const resumeRawLower = (resume.rawText || "").toLowerCase();
  const jobDescLower = (job.description || "").toLowerCase();

  // 1. Required & preferred skills comparison (55% weight)
  const targetSkills = job.requiredSkills.length > 0 ? job.requiredSkills : ["Software Engineering"];
  const matchingSkills: string[] = [];
  const missingSkills: string[] = [];

  for (const req of targetSkills) {
    const reqLower = req.toLowerCase();
    const matched =
      resumeSkillsLower.some((rs) => rs === reqLower || rs.includes(reqLower) || reqLower.includes(rs)) ||
      (reqLower.length >= 4 && resumeRawLower.includes(reqLower));
    if (matched) matchingSkills.push(req);
    else missingSkills.push(req);
  }

  const skillRatio = targetSkills.length > 0 ? matchingSkills.length / targetSkills.length : 0.5;
  const skillPoints = skillRatio * 55;

  // 2. Title & keyword overlap in job description (20% weight)
  const titleWords = normalizeTitle(job.title)
    .split(" ")
    .filter((w) => w.length >= 3);
  const resumeTitleWords = normalizeTitle(resume.targetRole || resume.title || "")
    .split(" ")
    .filter((w) => w.length >= 3);
  const relevantKeywords: string[] = [];

  for (const rs of resumeSkills) {
    if (jobDescLower.includes(rs.toLowerCase()) || job.title.toLowerCase().includes(rs.toLowerCase())) {
      if (!relevantKeywords.includes(rs)) relevantKeywords.push(rs);
    }
  }

  let titleOverlap = 0;
  for (const w of titleWords) {
    if (resumeTitleWords.includes(w) || resumeRawLower.includes(w)) titleOverlap += 1;
  }
  const titleRatio = titleWords.length > 0 ? Math.min(1, titleOverlap / titleWords.length) : 0.4;
  const keywordPoints = Math.min(20, titleRatio * 14 + Math.min(6, relevantKeywords.length * 1.5));

  // 3. Experience years alignment (15% weight)
  const candYears = resume.parsedData?.totalYearsExp;
  const reqMin = job.experienceMinYears;
  const reqMax = job.experienceMaxYears;
  let experienceMatch = "Not specified in resume or posting";
  let expPoints = 10;

  if (typeof candYears === "number" && typeof reqMin === "number") {
    if (candYears >= reqMin && (!reqMax || candYears <= reqMax + 2)) {
      experienceMatch = `Strong alignment (${candYears} yrs vs ${reqMin}${reqMax ? `–${reqMax}` : "+"} yrs required)`;
      expPoints = 15;
    } else if (candYears >= reqMin - 1) {
      experienceMatch = `Close alignment (${candYears} yrs vs ${reqMin}+ yrs required)`;
      expPoints = 12;
    } else if (candYears > (reqMax ?? reqMin) + 2) {
      experienceMatch = `Exceeds requirement (${candYears} yrs vs ${reqMin}–${reqMax ?? reqMin} yrs)`;
      expPoints = 13;
    } else {
      experienceMatch = `Below target (${candYears} yrs vs ${reqMin}+ yrs requested)`;
      expPoints = 6;
    }
  } else if (typeof candYears === "number") {
    experienceMatch = `${candYears} yrs experience on resume`;
    expPoints = 12;
  } else if (typeof reqMin === "number") {
    experienceMatch = `Role asks for ${reqMin}${reqMax ? `–${reqMax}` : "+"} yrs`;
    expPoints = 9;
  }

  // 4. Education & Certifications alignment (10% weight)
  const certs = resume.parsedData?.certifications || [];
  const edu = resume.parsedData?.education || [];
  let educationMatch = edu.length > 0 ? `${edu[0].degree}` : "Education not parsed";
  let eduPoints = edu.length > 0 ? 7 : 4;

  if (job.educationRequired) {
    const hasDegree = edu.some((e) => {
      const deg = e.degree.toLowerCase();
      if (job.educationRequired!.includes("PhD")) return /ph\.?d|doctor/i.test(deg);
      if (job.educationRequired!.includes("Master")) return /master|m\.sc|m\.eng|ph\.?d/i.test(deg);
      return /bachelor|b\.sc|b\.eng|b\.tech|master|ph\.?d/i.test(deg);
    });
    if (hasDegree) {
      educationMatch = `Meets ${job.educationRequired} (${edu[0]?.degree || "Verified"})`;
      eduPoints = 10;
    } else {
      educationMatch = `Posting notes ${job.educationRequired}`;
      eduPoints = 5;
    }
  } else if (certs.length > 0) {
    const matchedCert = certs.find((c) => jobDescLower.includes(c.toLowerCase()));
    if (matchedCert) {
      educationMatch += ` • Relevant cert: ${matchedCert}`;
      eduPoints = 10;
    } else {
      eduPoints = 8;
    }
  }

  const overallScore = Math.max(5, Math.min(99, Math.round(skillPoints + keywordPoints + expPoints + eduPoints)));

  const explanationParts: string[] = [];
  if (matchingSkills.length > 0) {
    explanationParts.push(
      `Matches ${matchingSkills.length}/${targetSkills.length} key skills (${matchingSkills.slice(0, 4).join(", ")})`
    );
  } else {
    explanationParts.push("Limited direct overlap on listed required skills");
  }
  explanationParts.push(experienceMatch);
  if (missingSkills.length > 0) {
    explanationParts.push(`Consider highlighting or upskilling on: ${missingSkills.slice(0, 3).join(", ")}`);
  }

  return {
    overallScore,
    matchingSkills,
    missingSkills,
    relevantKeywords: relevantKeywords.slice(0, 8),
    experienceMatch,
    educationMatch,
    explanation: explanationParts.join(". ") + ".",
  };
}

/**
 * Recommends the best-fitting resume among a user's uploaded resumes for a given job.
 */
export function recommendBestResumeForJob(
  resumes: ResumeRecord[],
  job: JobRecord
): { resume: ResumeRecord | null; evaluation: MatchEvaluation | null } {
  if (!resumes || resumes.length === 0) return { resume: null, evaluation: null };

  let bestResume = resumes[0];
  let bestEval = evaluateResumeJobMatch(resumes[0], job);

  for (let i = 1; i < resumes.length; i++) {
    const ev = evaluateResumeJobMatch(resumes[i], job);
    // Boost slight tiebreaker if resume is tagged for this job category
    const catBonus = resumes[i].categorySlug === job.categorySlug ? 3 : 0;
    const bestBonus = bestResume.categorySlug === job.categorySlug ? 3 : 0;
    if (ev.overallScore + catBonus > bestEval.overallScore + bestBonus) {
      bestResume = resumes[i];
      bestEval = ev;
    }
  }

  return { resume: bestResume, evaluation: bestEval };
}
