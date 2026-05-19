package java.dao;

import java.util.List;

import java.model.Student;

public interface IStudentDAO {
	
	public void save(Student p);
	public List<Student> getAllStudents();
	public List<Student> getStudentsByPage(int pageid, int total);
	public Student getStudentById(int id);
	public int count() ;
	public void update(Student p);
	public void delete(int id);
	public void delete();

}
