/** Rectangle R without the hole Q: four pieces. [x0, z0, x1, z1] */
export const around = (R, Q) => [[R[0], R[1], R[2], Q[1]], [R[0], Q[3], R[2], R[3]], [R[0], Q[1], Q[0], Q[3]], [Q[2], Q[1], R[2], Q[3]]];
