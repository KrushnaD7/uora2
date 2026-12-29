export interface BoardMember {
  name: string;
  qualification?: string;
  designation?: string;
  affiliation?: string;
  email: string;
}

const SAMBHAJINAGAR = "Chhatrapati Sambhajinagar, Maharashtra, India";

/** Editorial Board members of UJGSM, in the order the journal lists them. */
export const boardMembers: BoardMember[] = [
  {
    name: "Dr. Manohar S. Wankhade",
    designation: "Principal",
    affiliation: `Siddharth Library and Information Science College, ${SAMBHAJINAGAR}`,
    email: "manoharwankhade@gmail.com",
  },
  {
    name: "Dr. Satish B. Bhalerao",
    designation: "Senior Manager (Research and Development)",
    affiliation: "Siemens Limited, Aurangabad, Maharashtra, India",
    email: "satish.bhalerao@siemens.com",
  },
  {
    name: "Dr. Rohit R. Garbade",
    designation: "Manager – Metallurgy (Research and Development)",
    affiliation: "Varroc Engineering Limited, Aurangabad, Maharashtra, India",
    email: "Rohit.Garbade@varroc.com",
  },
  {
    name: "Dr. Vikram Bhutekar",
    designation: "Associate Professor",
    affiliation:
      "Sant Dnyaneshwar College of Arts and Science, Soygaon, Maharashtra, India",
    email: "vikrambhutekar55@gmail.com",
  },
  {
    name: "Dr. Kartik Sheshrao Gawande",
    designation: "Professor and Head, Department of History",
    affiliation:
      "Karmayogi Ankushrao Tope College of Arts, Commerce and Science",
    email: "kartikgawande111@gmail.com",
  },
  {
    name: "Dr. Manoj Dnyanba Mate",
    designation: "Central Training and Placement Coordinator",
    affiliation: `CSMSS Chhatrapati Shahu College of Engineering, ${SAMBHAJINAGAR}`,
    email: "manojmate28@gmail.com",
  },
  {
    name: "Dr. Gopnarayan Ramesh Shilvant",
    designation: "Assistant Professor",
    affiliation: `Siddharth Library and Information Science College, Padegaon, ${SAMBHAJINAGAR}`,
    email: "shilvantgopnarayan@rediffmail.com",
  },
  {
    name: "Dr. Pramod Herode",
    designation: "Principal",
    affiliation: `Dr. Ambedkar College of Law, ${SAMBHAJINAGAR}`,
    email: "pramod.herode@gmail.com",
  },
  {
    name: "Dr. Milind Athawale",
    designation:
      "Assistant Professor, Master in Mass Communication and Journalism (MAMCJ)",
    affiliation: `Siddharth Library and Information Science College, ${SAMBHAJINAGAR}`,
    email: "drmilindathawale@gmail.com",
  },
  {
    name: "Dr. Shantisagar K. Biradar",
    designation: "Principal",
    affiliation:
      "Matsyodari Shikshan Sanstha’s College of Engineering and Technology, Jalna, Maharashtra, India",
    email: "shantisagarbiradar@gmail.com",
  },
  {
    name: "Dr. Yuvraj Dhabadge",
    designation: "Professor",
    affiliation: `Dagdujirao Deshmukh Arts, Commerce and Science College, Waluj, ${SAMBHAJINAGAR}`,
    email: "yuvrajdhabadge@gmail.com",
  },
  {
    name: "Dr. Vaibhav V. Nemane",
    designation: "Post-Doctoral Fellow",
    affiliation:
      "Department of Metallurgical Engineering and Materials Science, Indian Institute of Technology Bombay (IIT Bombay), Mumbai, Maharashtra, India",
    email: "vaibhavnemane15@gmail.com",
  },
  {
    name: "Dr. Umesh S. Patharkar",
    email: "upatharkar150@gmail.com",
  },
  {
    name: "Dr. Manoj Motiram Ghadmode",
    qualification: "Ph.D. in Production Engineering",
    designation: "Director",
    affiliation: "Chaitanya Laser and Robotics LLP",
    email: "manojghadmode@gmail.com",
  },
  {
    name: "Dr. Rajendra Himmatrao Shinde",
    qualification: "Ph.D.",
    designation: "Associate Professor and Head",
    affiliation: `CSMSS Chhatrapati Shahu College of Engineering, ${SAMBHAJINAGAR}`,
    email: "rhshinde@csmssengg.org",
  },
  {
    name: "Dr. Sachin Ramchandra Jambhale",
    qualification: "Ph.D.",
    designation: "Associate Professor",
    affiliation: `CSMSS Chhatrapati Shahu College of Engineering, ${SAMBHAJINAGAR}`,
    email: "srjambhale@csmssengg.org",
  },
  {
    name: "Dr. Medha Kulkarni",
    qualification: "Ph.D.",
    designation: "Associate Professor",
    affiliation: `Institute of Management Research, MGM University, ${SAMBHAJINAGAR}`,
    email: "mkulkarni2@mgmu.ac.in",
  },
  {
    name: "Dr. Mohammad Haider",
    qualification: "Ph.D.",
    designation: "Associate Professor",
    affiliation: "Prince Musaid Bin Abdulrahman University, Saudi Arabia",
    email: "m.haider@seu.edu.sa",
  },
];
