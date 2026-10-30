// The translation tree is split into files so parallel work does not collide:
//   id.json / en.json              shared: common, nav, auth, settings, errors, photo, config, ...
//   id.student.json / en.student.json   student screens
//   id.canteen.json / en.canteen.json   canteen screens
//   id.admin.json / en.admin.json       admin screens
// Top-level keys must not repeat across files of one language. Every key exists in id and en.
import enAdmin from './en.admin.json';
import enCanteen from './en.canteen.json';
import en from './en.json';
import enStudent from './en.student.json';
import idAdmin from './id.admin.json';
import idCanteen from './id.canteen.json';
import id from './id.json';
import idStudent from './id.student.json';

export const idResource = { ...id, ...idStudent, ...idCanteen, ...idAdmin };
export const enResource = { ...en, ...enStudent, ...enCanteen, ...enAdmin };
